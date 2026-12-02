import type Stripe from "stripe";
import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import { env } from "../config/env.js";
import { getStripeGateway } from "../integrations/stripeClient.js";
import { Appointment, IAppointment } from "../models/Appointment.js";
import { Payment, IPayment, PaymentStatus } from "../models/Payment.js";
import { StripeWebhookEvent } from "../models/StripeWebhookEvent.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
} from "../utils/errors.js";
import { isValidObjectId } from "../utils/validation.js";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export interface PaymentDto {
  id: string;
  appointmentId: string;
  method: "cash" | "online";
  status: PaymentStatus;
  amount: number;
  currency: string;
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
  stripeRefundId: string | null;
  checkoutUrl: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  refundError: string | null;
  recordedBy: string | null;
  previousAmount: number | null;
  correctedBy: string | null;
  correctedAt: string | null;
  correctionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckoutInput {
  appointmentId: string;
  code?: string;
  authUser?: { sub: string; role: string };
}

export interface CheckoutResult {
  url: string;
  sessionId: string;
  paymentId: string;
}

export interface CorrectPaymentInput {
  amount: number;
  reason?: string;
  correctedBy: string;
}

interface AppointmentDoctorSummary {
  _id: Types.ObjectId;
  consultationFee: number;
  nameAr: string;
}

type AppointmentWithDoctor = Omit<IAppointment, "doctor"> & {
  doctor: AppointmentDoctorSummary;
};

function toPaymentDto(payment: IPayment): PaymentDto {
  return {
    id: String(payment._id),
    appointmentId: String(payment.appointmentId),
    method: payment.method,
    status: payment.status,
    amount: payment.amount,
    currency: payment.currency,
    stripeSessionId: payment.stripeSessionId ?? null,
    stripePaymentIntentId: payment.stripePaymentIntentId ?? null,
    stripeRefundId: payment.stripeRefundId ?? null,
    checkoutUrl: payment.checkoutUrl ?? null,
    paidAt: payment.paidAt?.toISOString() ?? null,
    refundedAt: payment.refundedAt?.toISOString() ?? null,
    refundError: payment.refundError ?? null,
    recordedBy: payment.recordedBy ? String(payment.recordedBy) : null,
    previousAmount:
      typeof payment.previousAmount === "number"
        ? payment.previousAmount
        : null,
    correctedBy: payment.correctedBy ? String(payment.correctedBy) : null,
    correctedAt: payment.correctedAt?.toISOString() ?? null,
    correctionReason: payment.correctionReason ?? null,
    createdAt: payment.createdAt.toISOString(),
    updatedAt: payment.updatedAt.toISOString(),
  };
}

function assertPositiveAmount(amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw createValidationError({ amount: ar.invalidPaymentAmount });
  }
  const piasters = Math.round(amount * 100);
  if (!Number.isSafeInteger(piasters) || piasters <= 0) {
    throw createValidationError({ amount: ar.invalidPaymentAmount });
  }
}

function normalizeReason(reason: unknown): string | undefined {
  if (reason === undefined) {
    return undefined;
  }
  if (typeof reason !== "string") {
    throw createValidationError({ reason: ar.invalidCorrectionReason });
  }
  const trimmed = reason.trim();
  if (trimmed.length > 200) {
    throw createValidationError({ reason: ar.invalidCorrectionReason });
  }
  return trimmed.length > 0 ? trimmed : undefined;
}

async function findAppointmentForCheckout(
  appointmentId: string,
): Promise<AppointmentWithDoctor> {
  const appointment = await Appointment.findById(appointmentId).populate<{
    doctor: { _id: Types.ObjectId; consultationFee: number; nameAr: string };
  }>("doctor", "consultationFee nameAr");
  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  return appointment as unknown as AppointmentWithDoctor;
}

function assertCheckoutAccess(
  appointment: AppointmentWithDoctor,
  input: CheckoutInput,
): void {
  const role = input.authUser?.role;
  if (role === "employee" || role === "doctor" || role === "admin") {
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }

  if (appointment.user) {
    if (!input.authUser) {
      throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
    }
    if (String(appointment.user) !== input.authUser.sub) {
      throw new AppError(403, "FORBIDDEN", ar.forbidden);
    }
    return;
  }

  const code = (input.code ?? "").trim();
  if (!code || code !== appointment.code) {
    if (input.authUser?.role === "patient") {
      throw new AppError(403, "FORBIDDEN", ar.forbidden);
    }
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }
}

function assertCheckoutState(appointment: AppointmentWithDoctor): void {
  if (appointment.paymentMethod === "cash") {
    throw new AppError(409, "INVALID_PAYMENT_METHOD", ar.invalidPaymentMethod);
  }
  if (appointment.status === "cancelled") {
    throw new AppError(409, "ALREADY_CANCELLED", ar.alreadyCancelled);
  }
  if (
    appointment.paymentStatus === "paid" ||
    appointment.paymentStatus === "refund_pending" ||
    appointment.paymentStatus === "refunded"
  ) {
    throw new AppError(
      409,
      "PAYMENT_ALREADY_SETTLED",
      ar.paymentAlreadySettled,
    );
  }
}

async function getReusablePayment(
  appointmentId: Types.ObjectId,
  now: Date,
): Promise<IPayment | null> {
  const payment = await Payment.findOne({
    appointmentId,
    method: "online",
    status: "pending",
  }).sort({ createdAt: -1 });
  if (!payment || !payment.stripeSessionId || !payment.checkoutUrl) {
    return null;
  }
  if (payment.expiresAt && payment.expiresAt.getTime() <= now.getTime()) {
    return null;
  }
  try {
    const session = await getStripeGateway().retrieveCheckoutSession(
      payment.stripeSessionId,
    );
    if (
      session.url &&
      session.expiresAt &&
      session.expiresAt.getTime() > now.getTime()
    ) {
      payment.checkoutUrl = session.url;
      payment.expiresAt = session.expiresAt;
      if (session.paymentIntentId && !payment.stripePaymentIntentId) {
        payment.stripePaymentIntentId = session.paymentIntentId;
      }
      await payment.save();
      return payment;
    }
  } catch {
    return null;
  }
  return null;
}

export async function createCheckoutSession(
  input: CheckoutInput,
): Promise<CheckoutResult> {
  const now = new Date();
  const fields: Record<string, string> = {};
  if (!isValidObjectId(input.appointmentId)) {
    fields.appointmentId = ar.appointmentNotFound;
  }
  if (input.code !== undefined && typeof input.code !== "string") {
    fields.code = ar.validationError;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  await expireOverdueOnlineAppointments(now);
  const appointment = await findAppointmentForCheckout(input.appointmentId);
  assertCheckoutAccess(appointment, input);
  assertCheckoutState(appointment);

  const amount = appointment.doctor.consultationFee;
  assertPositiveAmount(amount);

  const reusable = await getReusablePayment(appointment._id, now);
  if (reusable && reusable.checkoutUrl && reusable.stripeSessionId) {
    return {
      url: reusable.checkoutUrl,
      sessionId: reusable.stripeSessionId,
      paymentId: String(reusable._id),
    };
  }

  let session;
  try {
    session = await getStripeGateway().createCheckoutSession({
      amount,
      appointmentId: String(appointment._id),
      code: appointment.code,
    });
  } catch {
    throw new AppError(502, "CHECKOUT_FAILED", ar.checkoutFailed);
  }

  if (!session.url || !session.id) {
    throw new AppError(502, "CHECKOUT_FAILED", ar.checkoutFailed);
  }

  const existing = await Payment.findOne({
    appointmentId: appointment._id,
    method: "online",
    status: "pending",
  }).sort({ createdAt: -1 });

  let payment: IPayment;
  if (existing) {
    existing.amount = amount;
    existing.currency = "EGP";
    existing.stripeSessionId = session.id;
    existing.stripePaymentIntentId = session.paymentIntentId ?? undefined;
    existing.checkoutUrl = session.url;
    existing.expiresAt = session.expiresAt ?? undefined;
    existing.refundError = undefined;
    payment = await existing.save();
  } else {
    payment = await Payment.create({
      appointmentId: appointment._id,
      method: "online",
      status: "pending",
      amount,
      currency: "EGP",
      stripeSessionId: session.id,
      stripePaymentIntentId: session.paymentIntentId ?? undefined,
      checkoutUrl: session.url,
      expiresAt: session.expiresAt ?? undefined,
    });
  }

  if (appointment.paymentStatus !== "pending") {
    appointment.paymentStatus = "pending";
    await appointment.save();
  }

  return {
    url: session.url,
    sessionId: session.id,
    paymentId: String(payment._id),
  };
}

async function markEventProcessed(eventId: string): Promise<void> {
  await StripeWebhookEvent.updateOne(
    { eventId },
    {
      $set: { status: "processed", processedAt: new Date() },
      $unset: { errorMessage: "" },
    },
  );
}

async function markEventFailed(
  eventId: string,
  errorMessage: string,
): Promise<void> {
  await StripeWebhookEvent.updateOne(
    { eventId },
    { $set: { status: "failed", errorMessage: errorMessage.slice(0, 500) } },
  );
}

async function claimWebhookEvent(
  eventId: string,
  type: string,
): Promise<"claimed" | "duplicate" | "in_progress"> {
  const existing = await StripeWebhookEvent.findOne({ eventId });
  if (existing?.status === "processed") {
    return "duplicate";
  }
  if (existing?.status === "processing") {
    const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
    if (existing.updatedAt > staleBefore) {
      return "in_progress";
    }
  }
  if (existing) {
    existing.status = "processing";
    existing.type = type;
    existing.errorMessage = undefined;
    await existing.save();
    return "claimed";
  }
  try {
    await StripeWebhookEvent.create({
      eventId,
      type,
      status: "processing",
    });
    return "claimed";
  } catch {
    const after = await StripeWebhookEvent.findOne({ eventId });
    if (after?.status === "processed") {
      return "duplicate";
    }
    return "in_progress";
  }
}

function eventObject(event: Stripe.Event): Stripe.Event.Data.Object {
  return event.data.object;
}

async function handleCheckoutCompleted(event: Stripe.Event): Promise<void> {
  const session = eventObject(event) as Stripe.Checkout.Session;
  if (session.payment_status !== "paid") {
    return;
  }
  const appointmentId = session.metadata?.appointmentId;
  if (!isValidObjectId(appointmentId ?? "")) {
    return;
  }
  const appointment = await Appointment.findById(appointmentId).populate<{
    doctor: { consultationFee: number };
  }>("doctor", "consultationFee");
  if (!appointment || appointment.status === "cancelled") {
    return;
  }
  if (
    appointment.paymentStatus === "refunded" ||
    appointment.paymentStatus === "refund_pending"
  ) {
    return;
  }
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;
  let payment = await Payment.findOne({
    appointmentId: appointment._id,
    method: "online",
    stripeSessionId: session.id,
  });
  if (!payment) {
    payment = await Payment.findOne({
      appointmentId: appointment._id,
      method: "online",
    }).sort({ createdAt: -1 });
  }
  if (!payment) {
    const doctorFee =
      typeof (
        appointment as unknown as { doctor?: { consultationFee?: number } }
      ).doctor?.consultationFee === "number"
        ? (appointment as unknown as { doctor: { consultationFee: number } })
            .doctor.consultationFee
        : 0;
    const amount =
      doctorFee > 0
        ? doctorFee
        : typeof session.amount_total === "number"
          ? session.amount_total / 100
          : 0;
    payment = await Payment.create({
      appointmentId: appointment._id,
      method: "online",
      status: "pending",
      amount,
      currency: "EGP",
      stripeSessionId: session.id,
      stripePaymentIntentId: paymentIntentId,
    });
  }
  if (payment.status !== "paid") {
    payment.status = "paid";
    payment.paidAt = payment.paidAt ?? new Date();
  }
  if (paymentIntentId) {
    payment.stripePaymentIntentId = paymentIntentId;
  }
  if (typeof session.id === "string") {
    payment.stripeSessionId = session.id;
  }
  await payment.save();
  if (appointment.paymentStatus !== "paid") {
    appointment.paymentStatus = "paid";
    await appointment.save();
  }
}

async function markOnlinePaymentFailedBySession(
  session: Stripe.Checkout.Session,
): Promise<void> {
  const appointmentId = session.metadata?.appointmentId;
  if (!isValidObjectId(appointmentId ?? "")) {
    return;
  }
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment || appointment.status === "cancelled") {
    return;
  }
  if (
    appointment.paymentStatus === "paid" ||
    appointment.paymentStatus === "refund_pending" ||
    appointment.paymentStatus === "refunded"
  ) {
    return;
  }
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;
  const payment = await Payment.findOne({
    appointmentId: appointment._id,
    method: "online",
    stripeSessionId: session.id,
  });
  if (payment && payment.status === "pending") {
    payment.status = "failed";
    if (paymentIntentId) {
      payment.stripePaymentIntentId = paymentIntentId;
    }
    await payment.save();
  }
  if (appointment.paymentStatus === "pending") {
    appointment.paymentStatus = "failed";
    await appointment.save();
  }
}

async function markOnlinePaymentFailedByPaymentIntent(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  const payment = await Payment.findOne({
    stripePaymentIntentId: paymentIntent.id,
    method: "online",
  }).sort({ createdAt: -1 });
  if (!payment) {
    return;
  }
  const appointment = await Appointment.findById(payment.appointmentId);
  if (!appointment || appointment.status === "cancelled") {
    return;
  }
  if (
    appointment.paymentStatus === "paid" ||
    appointment.paymentStatus === "refund_pending" ||
    appointment.paymentStatus === "refunded"
  ) {
    return;
  }
  if (payment.status === "pending") {
    payment.status = "failed";
    await payment.save();
  }
  if (appointment.paymentStatus === "pending") {
    appointment.paymentStatus = "failed";
    await appointment.save();
  }
}

async function handleRefundEvent(event: Stripe.Event): Promise<void> {
  if (event.type === "refund.updated") {
    const refund = eventObject(event) as Stripe.Refund;
    if (refund.status !== "succeeded") {
      return;
    }
  }
  if (event.type === "charge.refunded") {
    const charge = eventObject(event) as Stripe.Charge;
    if (charge.refunded === false) {
      return;
    }
  }
  const obj = eventObject(event) as Stripe.Charge | Stripe.Refund;
  const paymentIntentId =
    typeof obj.payment_intent === "string"
      ? obj.payment_intent
      : obj.payment_intent?.id;
  if (!paymentIntentId) {
    return;
  }
  const payment = await Payment.findOne({
    stripePaymentIntentId: paymentIntentId,
    method: "online",
  }).sort({ createdAt: -1 });
  if (!payment) {
    return;
  }
  const appointment = await Appointment.findById(payment.appointmentId);
  if (!appointment) {
    return;
  }
  payment.status = "refunded";
  payment.refundedAt = payment.refundedAt ?? new Date();
  payment.refundError = undefined;
  if (event.type === "charge.refunded") {
    const charge = obj as Stripe.Charge;
    if (typeof charge.id === "string") {
      payment.stripeRefundId = payment.stripeRefundId ?? charge.id;
    }
  }
  if (event.type === "refund.updated") {
    const refund = obj as Stripe.Refund;
    if (typeof refund.id === "string") {
      payment.stripeRefundId = refund.id;
    }
  }
  await payment.save();
  if (appointment.paymentStatus !== "refunded") {
    appointment.paymentStatus = "refunded";
    await appointment.save();
  }
}

export async function processStripeWebhook(
  rawBody: Buffer,
  signature: string | undefined,
): Promise<{ received: true; duplicate?: boolean }> {
  if (!signature || !signature.trim()) {
    throw new AppError(400, "INVALID_SIGNATURE", ar.invalidSignature);
  }
  let event: Stripe.Event;
  try {
    event = getStripeGateway().constructWebhookEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    throw new AppError(400, "INVALID_SIGNATURE", ar.invalidSignature);
  }

  const claim = await claimWebhookEvent(event.id, event.type);
  if (claim === "duplicate") {
    return { received: true, duplicate: true };
  }
  if (claim === "in_progress") {
    return { received: true, duplicate: true };
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event);
        break;
      case "checkout.session.expired":
      case "checkout.session.async_payment_failed":
        await markOnlinePaymentFailedBySession(
          eventObject(event) as Stripe.Checkout.Session,
        );
        break;
      case "payment_intent.payment_failed":
        await markOnlinePaymentFailedByPaymentIntent(
          eventObject(event) as Stripe.PaymentIntent,
        );
        break;
      case "charge.refunded":
      case "refund.updated":
        await handleRefundEvent(event);
        break;
      default:
        break;
    }
    await markEventProcessed(event.id);
    return { received: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "WEBHOOK_FAILED";
    await markEventFailed(event.id, message);
    throw err;
  }
}

export async function expireOverdueOnlineAppointments(
  now: Date = new Date(),
): Promise<number> {
  const cutoff = new Date(now.getTime() - FIFTEEN_MINUTES_MS);
  const overdue = await Appointment.find({
    status: "confirmed",
    paymentMethod: "online",
    paymentStatus: { $in: ["pending", "failed"] },
    createdAt: { $lte: cutoff },
  }).select("_id paymentStatus");

  let changed = 0;
  for (const appointment of overdue) {
    const updated = await Appointment.findOneAndUpdate(
      {
        _id: appointment._id,
        status: "confirmed",
        paymentMethod: "online",
        paymentStatus: { $in: ["pending", "failed"] },
      },
      {
        $set: {
          status: "cancelled",
          cancelledAt: now,
          cancelledBy: "system",
        },
      },
      { returnDocument: "after" },
    );
    if (!updated) {
      continue;
    }
    await Payment.updateMany(
      {
        appointmentId: updated._id,
        method: "online",
        status: "pending",
      },
      {
        $set: {
          status: "failed",
        },
      },
    );
    changed += 1;
  }
  return changed;
}

let expiryTimer: NodeJS.Timeout | null = null;

export function startOnlineExpiryScheduler(): void {
  if (expiryTimer) {
    return;
  }
  expiryTimer = setInterval(() => {
    void expireOverdueOnlineAppointments().catch(() => undefined);
  }, 60_000);
  expiryTimer.unref();
}

export function stopOnlineExpiryScheduler(): void {
  if (!expiryTimer) {
    return;
  }
  clearInterval(expiryTimer);
  expiryTimer = null;
}

export async function initiateOnlineRefundForAppointment(input: {
  appointmentId: string;
  reason?: string;
}): Promise<void> {
  const payment = await Payment.findOne({
    appointmentId: input.appointmentId,
    method: "online",
  }).sort({ createdAt: -1 });
  if (!payment) {
    throw new AppError(409, "REFUND_NOT_POSSIBLE", ar.refundNotPossible);
  }
  if (payment.status === "refunded" || payment.status === "refund_pending") {
    return;
  }
  if (payment.status !== "paid") {
    throw new AppError(409, "REFUND_NOT_POSSIBLE", ar.refundNotPossible);
  }
  if (!payment.stripePaymentIntentId) {
    payment.refundError = "MISSING_PAYMENT_INTENT";
    await payment.save();
    throw new AppError(409, "REFUND_NOT_POSSIBLE", ar.refundNotPossible);
  }
  try {
    const refund = await getStripeGateway().createRefund({
      paymentIntentId: payment.stripePaymentIntentId,
    });
    payment.status = "refund_pending";
    payment.stripeRefundId = refund.id;
    payment.refundError = undefined;
    await payment.save();
    await Appointment.updateOne(
      { _id: payment.appointmentId },
      { $set: { paymentStatus: "refund_pending" } },
    );
  } catch (err) {
    payment.refundError =
      err instanceof Error ? err.message.slice(0, 500) : "REFUND_FAILED";
    await payment.save();
    await Appointment.updateOne(
      { _id: payment.appointmentId },
      { $set: { paymentStatus: "refund_pending" } },
    );
    throw new AppError(502, "STRIPE_REFUND_FAILED", ar.refundFailed);
  }
}

export async function retryOnlineRefund(
  paymentId: string,
): Promise<PaymentDto> {
  if (!isValidObjectId(paymentId)) {
    throw createNotFoundError(ar.paymentNotFound);
  }
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw createNotFoundError(ar.paymentNotFound);
  }
  if (payment.method !== "online") {
    throw new AppError(409, "REFUND_NOT_POSSIBLE", ar.refundNotPossible);
  }
  if (payment.status === "refunded") {
    return toPaymentDto(payment);
  }
  if (payment.status !== "paid" && payment.status !== "refund_pending") {
    throw new AppError(409, "REFUND_NOT_POSSIBLE", ar.refundNotPossible);
  }
  if (!payment.stripePaymentIntentId) {
    throw new AppError(409, "REFUND_NOT_POSSIBLE", ar.refundNotPossible);
  }
  try {
    const refund = await getStripeGateway().createRefund({
      paymentIntentId: payment.stripePaymentIntentId,
    });
    payment.status = "refund_pending";
    payment.stripeRefundId = refund.id;
    payment.refundError = undefined;
    await payment.save();
    await Appointment.updateOne(
      { _id: payment.appointmentId },
      { $set: { paymentStatus: "refund_pending" } },
    );
    return toPaymentDto(payment);
  } catch (err) {
    payment.refundError =
      err instanceof Error ? err.message.slice(0, 500) : "REFUND_FAILED";
    await payment.save();
    throw new AppError(502, "STRIPE_REFUND_FAILED", ar.refundFailed);
  }
}

export async function listPayments(filters: {
  appointmentId?: string;
  status?: string;
  method?: string;
}): Promise<PaymentDto[]> {
  const query: Record<string, unknown> = {};
  if (filters.appointmentId) {
    if (!isValidObjectId(filters.appointmentId)) {
      throw createValidationError({ appointmentId: ar.appointmentNotFound });
    }
    query.appointmentId = new Types.ObjectId(filters.appointmentId);
  }
  if (filters.status) {
    const allowed = ["pending", "paid", "refund_pending", "refunded", "failed"];
    if (!allowed.includes(filters.status)) {
      throw createValidationError({ status: ar.validationError });
    }
    query.status = filters.status;
  }
  if (filters.method) {
    const allowed = ["cash", "online"];
    if (!allowed.includes(filters.method)) {
      throw createValidationError({ method: ar.invalidPaymentMethod });
    }
    query.method = filters.method;
  }
  const payments = await Payment.find(query).sort({ createdAt: -1 });
  return payments.map(toPaymentDto);
}

export async function correctPayment(
  paymentId: string,
  input: CorrectPaymentInput,
): Promise<PaymentDto> {
  if (!isValidObjectId(paymentId)) {
    throw createNotFoundError(ar.paymentNotFound);
  }
  assertPositiveAmount(input.amount);
  const reason = normalizeReason(input.reason);
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw createNotFoundError(ar.paymentNotFound);
  }
  payment.previousAmount = payment.amount;
  payment.amount = input.amount;
  payment.correctedBy = new Types.ObjectId(input.correctedBy);
  payment.correctedAt = new Date();
  payment.correctionReason = reason;
  await payment.save();
  return toPaymentDto(payment);
}

export async function getPaymentById(paymentId: string): Promise<PaymentDto> {
  if (!isValidObjectId(paymentId)) {
    throw createNotFoundError(ar.paymentNotFound);
  }
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw createNotFoundError(ar.paymentNotFound);
  }
  return toPaymentDto(payment);
}
