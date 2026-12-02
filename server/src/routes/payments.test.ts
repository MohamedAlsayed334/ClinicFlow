import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import Stripe from "stripe";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { Appointment } from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import { Payment } from "../models/Payment.js";
import { StripeWebhookEvent } from "../models/StripeWebhookEvent.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";
import { User } from "../models/User.js";
import {
  setStripeGateway,
  type StripeGateway,
} from "../integrations/stripeClient.js";
import { env } from "../config/env.js";

const NOW = new Date("2026-12-01T08:00:00.000Z");
const SLOT = "2026-12-02T09:00:00.000Z";
const WEBHOOK_SECRET = "whsec_test_secret";

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;
let doctorId: string;

function stripeEvent(type: string, object: Record<string, unknown>) {
  return {
    id: `evt_${type.replace(/\./g, "_")}_${Math.random().toString(36).slice(2)}`,
    type,
    data: { object },
  };
}

function signPayload(payload: string, secret = WEBHOOK_SECRET): string {
  return Stripe.webhooks.generateTestHeaderString({
    payload,
    secret,
  });
}

async function createPatient(email = "patient@example.com") {
  const password = "StrongPass123";
  await User.create({
    name: "مريض",
    email,
    role: "patient",
    passwordHash: await bcrypt.hash(password, 10),
  });
  const agent = request.agent(api);
  await agent.post("/api/auth/login").send({ email, password });
  return agent;
}

async function createStaff(
  role: "employee" | "doctor" | "admin",
  email: string,
) {
  const password = "StrongPass123";
  await User.create({
    name: "موظف",
    email,
    role,
    passwordHash: await bcrypt.hash(password, 10),
  });
  const agent = request.agent(api);
  await agent.post("/api/auth/login").send({ email, password });
  return agent;
}

async function bookOnline(userAgent?: ReturnType<typeof request.agent>) {
  const req = userAgent
    ? userAgent.post("/api/appointments")
    : request(api).post("/api/appointments");
  const res = await req.send({
    doctorId,
    startsAt: SLOT,
    patientName: "مريض الحجز",
    patientPhone: "01012345678",
    paymentMethod: "online",
  });
  return res;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Appointment.init();
  await Payment.init();
  await StripeWebhookEvent.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  env.STRIPE_SECRET_KEY = "sk_test_123";
  env.CLIENT_ORIGIN = "http://localhost:5173";
  await Appointment.deleteMany({});
  await Payment.deleteMany({});
  await StripeWebhookEvent.deleteMany({});
  await User.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Area.deleteMany({});
  api = createApp();

  const specialty = await Specialty.create({ nameAr: "أطفال" });
  const area = await Area.create({ nameAr: "مدينة نصر" });
  const doctor = await Doctor.create({
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    specialty: specialty._id,
    area: area._id,
    yearsOfExperience: 8,
    rating: 4.8,
    reviewCount: 120,
    consultationFee: 300,
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    weeklySchedule: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      startTime: "10:00",
      endTime: "18:00",
    })),
  });
  doctorId = String(doctor._id);
});

afterEach(() => {
  setStripeGateway(null);
  vi.useRealTimers();
});

describe("POST /api/payments/checkout", () => {
  it("creates a hosted checkout session for the logged-in owner", async () => {
    const createCheckoutSession = vi.fn().mockResolvedValue({
      id: "cs_test_123",
      url: "https://checkout.stripe.com/c/pay/cs_test_123",
      paymentIntentId: "pi_test_123",
      expiresAt: new Date("2026-12-01T08:30:00.000Z"),
    });
    setStripeGateway({
      createCheckoutSession,
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const patient = await createPatient();
    const booking = await bookOnline(patient);
    const appointmentId = booking.body.appointment.id as string;

    const res = await patient
      .post("/api/payments/checkout")
      .send({ appointmentId });

    expect(res.status).toBe(200);
    expect(res.body.url).toBe("https://checkout.stripe.com/c/pay/cs_test_123");
    expect(res.body.sessionId).toBe("cs_test_123");
    expect(createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 300,
        appointmentId,
        code: booking.body.appointment.code,
      }),
    );

    const payment = await Payment.findOne({ appointmentId });
    expect(payment?.status).toBe("pending");
    expect(payment?.method).toBe("online");
    expect(payment?.amount).toBe(300);
    expect(payment?.currency).toBe("EGP");
    expect(payment?.stripeSessionId).toBe("cs_test_123");
  });

  it("allows guest checkout with matching booking code", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn().mockResolvedValue({
        id: "cs_guest",
        url: "https://checkout.stripe.com/c/pay/cs_guest",
        paymentIntentId: "pi_guest",
        expiresAt: new Date("2026-12-01T08:30:00.000Z"),
      }),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const booking = await bookOnline();
    const res = await request(api).post("/api/payments/checkout").send({
      appointmentId: booking.body.appointment.id,
      code: booking.body.appointment.code,
    });

    expect(res.status).toBe(200);
    expect(res.body.url).toContain("cs_guest");
  });

  it("rejects staff, other patients, and missing guest code", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn(),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const owner = await createPatient("owner@example.com");
    const other = await createPatient("other@example.com");
    const employee = await createStaff("employee", "employee@example.com");
    const booking = await bookOnline(owner);
    const appointmentId = booking.body.appointment.id as string;

    const otherRes = await other
      .post("/api/payments/checkout")
      .send({ appointmentId });
    const staffRes = await employee
      .post("/api/payments/checkout")
      .send({ appointmentId });
    const unauthRes = await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId });
    const guestBooking = await request(api).post("/api/appointments").send({
      doctorId,
      startsAt: "2026-12-02T09:30:00.000Z",
      patientName: "مريض ضيف",
      patientPhone: "01012345678",
      paymentMethod: "online",
    });
    const missingGuestCodeRes = await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId: guestBooking.body.appointment.id });

    expect(otherRes.status).toBe(403);
    expect(staffRes.status).toBe(403);
    expect(unauthRes.status).toBe(401);
    expect(missingGuestCodeRes.status).toBe(403);
  });

  it("returns validation error for invalid appointment id", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn(),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const res = await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId: "not-an-id" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields.appointmentId).toBeTruthy();
  });

  it("reuses an open pending checkout session and refreshes an expired one", async () => {
    const createCheckoutSession = vi
      .fn()
      .mockResolvedValueOnce({
        id: "cs_open",
        url: "https://checkout.stripe.com/c/pay/cs_open",
        paymentIntentId: "pi_open",
        expiresAt: new Date("2026-12-01T08:30:00.000Z"),
      })
      .mockResolvedValueOnce({
        id: "cs_fresh",
        url: "https://checkout.stripe.com/c/pay/cs_fresh",
        paymentIntentId: "pi_fresh",
        expiresAt: new Date("2026-12-01T09:30:00.000Z"),
      });
    const retrieveCheckoutSession = vi
      .fn()
      .mockResolvedValueOnce({
        id: "cs_open",
        url: "https://checkout.stripe.com/c/pay/cs_open",
        paymentIntentId: "pi_open",
        expiresAt: new Date("2026-12-01T08:30:00.000Z"),
      })
      .mockResolvedValueOnce({
        id: "cs_open",
        url: "https://checkout.stripe.com/c/pay/cs_open",
        paymentIntentId: "pi_open",
        expiresAt: new Date("2026-12-01T08:05:00.000Z"),
      });
    setStripeGateway({
      createCheckoutSession,
      retrieveCheckoutSession,
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const booking = await bookOnline();
    const appointmentId = booking.body.appointment.id as string;
    const code = booking.body.appointment.code as string;

    const first = await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId, code });
    const second = await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId, code });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.sessionId).toBe("cs_open");
    expect(createCheckoutSession).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-12-01T08:10:00.000Z"));
    const third = await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId, code });

    expect(third.status).toBe(200);
    expect(third.body.sessionId).toBe("cs_fresh");
    expect(createCheckoutSession).toHaveBeenCalledTimes(2);
  });

  it("returns conflict for cash, cancelled, and settled appointments", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn(),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const cashBooking = await request(api).post("/api/appointments").send({
      doctorId,
      startsAt: "2026-12-02T09:30:00.000Z",
      patientName: "مريض نقدي",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    });
    const cashRes = await request(api).post("/api/payments/checkout").send({
      appointmentId: cashBooking.body.appointment.id,
      code: cashBooking.body.appointment.code,
    });
    expect(cashRes.status).toBe(409);
    expect(cashRes.body.error.code).toBe("INVALID_PAYMENT_METHOD");

    const onlineBooking = await bookOnline();
    await Appointment.updateOne(
      { _id: onlineBooking.body.appointment.id },
      {
        $set: {
          status: "cancelled",
          cancelledAt: new Date(),
          cancelledBy: "guest",
        },
      },
    );
    const cancelledRes = await request(api)
      .post("/api/payments/checkout")
      .send({
        appointmentId: onlineBooking.body.appointment.id,
        code: onlineBooking.body.appointment.code,
      });
    expect(cancelledRes.status).toBe(409);
    expect(cancelledRes.body.error.code).toBe("ALREADY_CANCELLED");

    const paidBooking = await bookOnline();
    await Appointment.updateOne(
      { _id: paidBooking.body.appointment.id },
      { $set: { paymentStatus: "paid" } },
    );
    const paidRes = await request(api).post("/api/payments/checkout").send({
      appointmentId: paidBooking.body.appointment.id,
      code: paidBooking.body.appointment.code,
    });
    expect(paidRes.status).toBe(409);
    expect(paidRes.body.error.code).toBe("PAYMENT_ALREADY_SETTLED");
  });
});

describe("POST /api/payments/webhook", () => {
  it("rejects missing or invalid signature", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn(),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: () => {
        throw new Error("bad signature");
      },
    } as StripeGateway);

    const payload = JSON.stringify(
      stripeEvent("checkout.session.completed", {}),
    );
    const missing = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .send(payload);
    const invalid = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", "bad")
      .send(payload);

    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe("INVALID_SIGNATURE");
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("INVALID_SIGNATURE");
  });

  it("marks online payment paid on checkout.session.completed and is idempotent", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn().mockResolvedValue({
        id: "cs_test_paid",
        url: "https://checkout.stripe.com/c/pay/cs_test_paid",
        paymentIntentId: "pi_test_paid",
        expiresAt: new Date("2026-12-01T08:30:00.000Z"),
      }),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const booking = await bookOnline();
    const appointmentId = booking.body.appointment.id as string;
    const code = booking.body.appointment.code as string;
    await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId, code });

    const event = stripeEvent("checkout.session.completed", {
      id: "cs_test_paid",
      payment_status: "paid",
      payment_intent: "pi_test_paid",
      metadata: { appointmentId, code },
    });
    const payload = JSON.stringify(event);
    const signature = signPayload(payload);

    const first = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signature)
      .send(payload);
    const second = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signature)
      .send(payload);

    expect(first.status).toBe(200);
    expect(first.body.duplicate).not.toBe(true);
    expect(second.status).toBe(200);
    expect(second.body.duplicate).toBe(true);

    const payment = await Payment.findOne({ appointmentId });
    const appointment = await Appointment.findById(appointmentId);
    expect(payment?.status).toBe("paid");
    expect(payment?.stripePaymentIntentId).toBe("pi_test_paid");
    expect(appointment?.paymentStatus).toBe("paid");
    expect(await StripeWebhookEvent.countDocuments({ eventId: event.id })).toBe(
      1,
    );
  });

  it("retries a failed webhook event after a transient domain error", async () => {
    const baseGateway: StripeGateway = {
      createCheckoutSession: vi.fn().mockResolvedValue({
        id: "cs_retry",
        url: "https://checkout.stripe.com/c/pay/cs_retry",
        paymentIntentId: "pi_retry",
        expiresAt: new Date("2026-12-01T08:30:00.000Z"),
      }),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    };
    setStripeGateway(baseGateway);

    const booking = await bookOnline();
    const appointmentId = booking.body.appointment.id as string;
    const code = booking.body.appointment.code as string;
    await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId, code });

    const event = stripeEvent("checkout.session.completed", {
      id: "cs_retry",
      payment_status: "paid",
      payment_intent: "pi_retry",
      metadata: { appointmentId, code },
    });
    const payload = JSON.stringify(event);
    const signature = signPayload(payload);

    const findOneSpy = vi
      .spyOn(Payment, "findOne")
      .mockRejectedValueOnce(new Error("DB_TRANSIENT_ERROR"));
    const failed = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signature)
      .send(payload);
    findOneSpy.mockRestore();

    expect(failed.status).toBe(500);
    const claim = await StripeWebhookEvent.findOne({ eventId: event.id });
    expect(claim?.status).toBe("failed");

    const retried = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signature)
      .send(payload);

    expect(retried.status).toBe(200);
    const completedClaim = await StripeWebhookEvent.findOne({
      eventId: event.id,
    });
    expect(completedClaim?.status).toBe("processed");
    const payment = await Payment.findOne({ appointmentId });
    const appointment = await Appointment.findById(appointmentId);
    expect(payment?.status).toBe("paid");
    expect(appointment?.paymentStatus).toBe("paid");
  });

  it("marks payment failed on expired or failed checkout events", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn().mockResolvedValue({
        id: "cs_test_fail",
        url: "https://checkout.stripe.com/c/pay/cs_test_fail",
        paymentIntentId: "pi_test_fail",
        expiresAt: new Date("2026-12-01T08:30:00.000Z"),
      }),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const booking = await bookOnline();
    const appointmentId = booking.body.appointment.id as string;
    const code = booking.body.appointment.code as string;
    await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId, code });

    const event = stripeEvent("checkout.session.expired", {
      id: "cs_test_fail",
      metadata: { appointmentId, code },
    });
    const payload = JSON.stringify(event);
    const res = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signPayload(payload))
      .send(payload);

    expect(res.status).toBe(200);
    const payment = await Payment.findOne({ appointmentId });
    const appointment = await Appointment.findById(appointmentId);
    expect(payment?.status).toBe("failed");
    expect(appointment?.paymentStatus).toBe("failed");
  });
});

describe("cancellation refund and expiry", () => {
  it("initiates online refund on cancellation and marks refunded on webhook", async () => {
    const createRefund = vi
      .fn()
      .mockResolvedValue({ id: "re_test_123", status: "pending" });
    setStripeGateway({
      createCheckoutSession: vi.fn().mockResolvedValue({
        id: "cs_test_refund",
        url: "https://checkout.stripe.com/c/pay/cs_test_refund",
        paymentIntentId: "pi_test_refund",
        expiresAt: new Date("2026-12-01T08:30:00.000Z"),
      }),
      retrieveCheckoutSession: vi.fn(),
      createRefund,
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const booking = await bookOnline();
    const appointmentId = booking.body.appointment.id as string;
    const code = booking.body.appointment.code as string;
    await request(api)
      .post("/api/payments/checkout")
      .send({ appointmentId, code });

    const paidPayload = JSON.stringify(
      stripeEvent("checkout.session.completed", {
        id: "cs_test_refund",
        payment_status: "paid",
        payment_intent: "pi_test_refund",
        metadata: { appointmentId, code },
      }),
    );
    await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signPayload(paidPayload))
      .send(paidPayload);

    const cancelRes = await request(api)
      .post("/api/appointments/cancel")
      .send({ code, phone: "01012345678" });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.appointment.status).toBe("cancelled");
    expect(cancelRes.body.appointment.paymentStatus).toBe("refund_pending");
    expect(createRefund).toHaveBeenCalledWith({
      paymentIntentId: "pi_test_refund",
    });

    const refundedPayload = JSON.stringify(
      stripeEvent("charge.refunded", {
        id: "ch_test_123",
        payment_intent: "pi_test_refund",
      }),
    );
    const webhookRes = await request(api)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("stripe-signature", signPayload(refundedPayload))
      .send(refundedPayload);

    expect(webhookRes.status).toBe(200);
    const payment = await Payment.findOne({ appointmentId });
    const appointment = await Appointment.findById(appointmentId);
    expect(payment?.status).toBe("refunded");
    expect(appointment?.paymentStatus).toBe("refunded");
  });

  it("expires unpaid online appointments after 15 minutes and frees the slot", async () => {
    setStripeGateway({
      createCheckoutSession: vi.fn(),
      retrieveCheckoutSession: vi.fn(),
      createRefund: vi.fn(),
      constructWebhookEvent: Stripe.webhooks.constructEvent.bind(
        Stripe.webhooks,
      ),
    } as StripeGateway);

    const booking = await bookOnline();
    const appointmentId = booking.body.appointment.id as string;

    vi.setSystemTime(new Date(NOW.getTime() + 15 * 60 * 1000 - 1));
    const before = await request(api).get(`/api/doctors/${doctorId}/slots`);
    const slotStillTaken = before.body.days
      .flatMap((day: { slots: Array<{ startsAt: string }> }) => day.slots)
      .some((slot: { startsAt: string }) => slot.startsAt === SLOT);
    expect(slotStillTaken).toBe(false);

    vi.setSystemTime(new Date(NOW.getTime() + 15 * 60 * 1000));
    const after = await request(api).get(`/api/doctors/${doctorId}/slots`);
    const slotReleased = after.body.days
      .flatMap((day: { slots: Array<{ startsAt: string }> }) => day.slots)
      .some((slot: { startsAt: string }) => slot.startsAt === SLOT);
    expect(slotReleased).toBe(true);

    const appointment = await Appointment.findById(appointmentId);
    expect(appointment?.status).toBe("cancelled");
    expect(appointment?.cancelledBy).toBe("system");

    const rebook = await request(api).post("/api/appointments").send({
      doctorId,
      startsAt: SLOT,
      patientName: "مريض ثاني",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    });
    expect(rebook.status).toBe(201);
  });
});
