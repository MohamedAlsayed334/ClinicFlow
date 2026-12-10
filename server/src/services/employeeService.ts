import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import { Appointment } from "../models/Appointment.js";
import { IPayment, Payment } from "../models/Payment.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
} from "../utils/errors.js";
import { isValidPhone, normalizePhone } from "../utils/validation.js";
import {
  bookAppointment,
  type BookAppointmentInput,
} from "./appointmentsService.js";
import { expireOverdueOnlineAppointments } from "./paymentsService.js";
import {
  QUEUE_DOCTOR_FIELDS,
  QueueAppointmentDto,
  QueueAppointmentRecord,
  QueueDoctorSummary,
  splitAppointmentQueue,
  toQueueAppointmentDto,
} from "./appointmentQueue.js";

export interface DeskCredentials {
  code: string;
  phone: string;
  employeeId: string;
}

export interface CashPaymentDto {
  id: string;
  appointmentId: string;
  method: "cash";
  status: "paid";
  amount: number;
  currency: string;
  paidAt: string | null;
  recordedBy: string | null;
}

type DeskAppointment = QueueAppointmentRecord & {
  save: () => Promise<unknown>;
};

function toCashPaymentDto(payment: IPayment): CashPaymentDto {
  return {
    id: String(payment._id),
    appointmentId: String(payment.appointmentId),
    method: "cash",
    status: "paid",
    amount: payment.amount,
    currency: payment.currency,
    paidAt: payment.paidAt?.toISOString() ?? null,
    recordedBy: payment.recordedBy ? String(payment.recordedBy) : null,
  };
}

async function findDeskAppointment(
  credentials: Pick<DeskCredentials, "code" | "phone">,
): Promise<DeskAppointment> {
  const code = credentials.code.trim().toUpperCase();
  if (!code) {
    throw createValidationError({ code: ar.appointmentNotFound });
  }
  if (!isValidPhone(credentials.phone)) {
    throw createValidationError({ phone: ar.invalidPhone });
  }

  const appointment = await Appointment.findOne({ code })
    .populate<{ doctor: QueueDoctorSummary }>("doctor", QUEUE_DOCTOR_FIELDS)
    .populate<{ bookedBy?: { name: string } | null }>("bookedBy", "name");

  if (
    !appointment ||
    appointment.patientPhone !== normalizePhone(credentials.phone)
  ) {
    throw createNotFoundError(ar.appointmentNotFound);
  }

  return appointment as unknown as DeskAppointment;
}

function assertConfirmed(appointment: DeskAppointment): void {
  if (appointment.status === "cancelled") {
    throw new AppError(422, "APPOINTMENT_CANCELLED", ar.appointmentCancelled);
  }
  if (appointment.status === "no_show") {
    throw new AppError(422, "APPOINTMENT_NO_SHOW", ar.cannotMarkNoShow);
  }
}

export async function listEmployeeAppointments(): Promise<{
  today: QueueAppointmentDto[];
  upcoming: QueueAppointmentDto[];
}> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointments = await Appointment.find({
    status: { $in: ["confirmed", "no_show"] },
  })
    .populate<{ doctor: QueueDoctorSummary }>("doctor", QUEUE_DOCTOR_FIELDS)
    .populate("bookedBy", "name")
    .sort({ startsAt: 1 });

  return splitAppointmentQueue(
    appointments as unknown as QueueAppointmentRecord[],
    now,
  );
}

export async function bookAppointmentForPatient(input: {
  doctorId: string;
  startsAt: string;
  patientName: string;
  patientPhone: string;
  paymentMethod?: string;
  employeeId: string;
}): Promise<QueueAppointmentDto> {
  const payload: BookAppointmentInput = {
    doctorId: input.doctorId,
    startsAt: input.startsAt,
    patientName: input.patientName,
    patientPhone: input.patientPhone,
    paymentMethod: input.paymentMethod ?? "cash",
    bookedBy: input.employeeId,
  };
  const { appointment } = await bookAppointment(payload);
  const record = await Appointment.findById(appointment.id)
    .populate<{ doctor: QueueDoctorSummary }>("doctor", QUEUE_DOCTOR_FIELDS)
    .populate("bookedBy", "name");
  if (!record) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  return toQueueAppointmentDto(record as unknown as QueueAppointmentRecord);
}

export async function checkInAppointment(
  credentials: DeskCredentials,
): Promise<QueueAppointmentDto> {
  const appointment = await findDeskAppointment(credentials);
  assertConfirmed(appointment);

  if (!appointment.checkedInAt) {
    appointment.checkedInAt = new Date();
    appointment.checkedInBy = new Types.ObjectId(credentials.employeeId);
    await appointment.save();
  }

  return toQueueAppointmentDto(appointment);
}

export async function recordCashPayment(
  credentials: DeskCredentials,
): Promise<{ appointment: QueueAppointmentDto; payment: CashPaymentDto }> {
  const appointment = await findDeskAppointment(credentials);
  assertConfirmed(appointment);

  if (appointment.paymentMethod !== "cash") {
    throw new AppError(
      409,
      "INVALID_PAYMENT_METHOD",
      ar.employeeCannotRecordCash,
    );
  }
  if (appointment.paymentStatus !== "pending") {
    throw new AppError(
      409,
      "PAYMENT_ALREADY_SETTLED",
      ar.paymentAlreadySettled,
    );
  }

  const payment = await Payment.create({
    appointmentId: appointment._id,
    method: "cash",
    status: "paid",
    amount: appointment.doctor.consultationFee,
    currency: "EGP",
    paidAt: new Date(),
    recordedBy: new Types.ObjectId(credentials.employeeId),
  });

  appointment.paymentStatus = "paid";
  await appointment.save();

  return {
    appointment: toQueueAppointmentDto(appointment),
    payment: toCashPaymentDto(payment),
  };
}
