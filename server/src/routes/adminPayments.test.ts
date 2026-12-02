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
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { Appointment } from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import { Payment } from "../models/Payment.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";
import { User } from "../models/User.js";
import { setStripeGateway } from "../integrations/stripeClient.js";

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;
let doctorId: string;

async function loginAs(
  role: "admin" | "employee" | "patient" | "doctor",
  email: string,
) {
  const password = "StrongPass123";
  await User.create({
    name: "مستخدم",
    email,
    role,
    passwordHash: await bcrypt.hash(password, 10),
  });
  const agent = request.agent(api);
  await agent.post("/api/auth/login").send({ email, password });
  return agent;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Appointment.init();
  await Payment.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Appointment.deleteMany({});
  await Payment.deleteMany({});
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
});

describe("admin payments", () => {
  it("allows admin to list and correct payment amounts with audit fields", async () => {
    const appointment = await Appointment.create({
      code: "ABCDEFGH",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: new Date("2026-12-02T09:00:00.000Z"),
      endsAt: new Date("2026-12-02T09:30:00.000Z"),
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "paid",
    });
    const payment = await Payment.create({
      appointmentId: appointment._id,
      method: "cash",
      status: "paid",
      amount: 300,
      currency: "EGP",
    });

    const admin = await loginAs("admin", "admin@example.com");
    const listRes = await admin.get("/api/admin/payments");
    expect(listRes.status).toBe(200);
    expect(listRes.body.payments).toHaveLength(1);

    const patchRes = await admin
      .patch(`/api/admin/payments/${String(payment._id)}`)
      .send({ amount: 350, reason: "تصحيح مبلغ" });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.payment.amount).toBe(350);
    expect(patchRes.body.payment.previousAmount).toBe(300);
    expect(patchRes.body.payment.correctionReason).toBe("تصحيح مبلغ");
    expect(patchRes.body.payment.correctedBy).toBeTruthy();
    expect(patchRes.body.payment.correctedAt).toBeTruthy();

    const doctor = await Doctor.findById(doctorId);
    expect(doctor?.consultationFee).toBe(300);
  });

  it("rejects unauthenticated and non-admin users", async () => {
    const payment = await Payment.create({
      appointmentId: new mongoose.Types.ObjectId(),
      method: "cash",
      status: "paid",
      amount: 300,
      currency: "EGP",
    });

    const unauth = await request(api)
      .patch(`/api/admin/payments/${String(payment._id)}`)
      .send({ amount: 350 });
    expect(unauth.status).toBe(401);

    for (const role of ["employee", "doctor", "patient"] as const) {
      const agent = await loginAs(role, `${role}@example.com`);
      const res = await agent
        .patch(`/api/admin/payments/${String(payment._id)}`)
        .send({ amount: 350 });
      expect(res.status).toBe(403);
    }
  });

  it("validates payment correction input", async () => {
    const admin = await loginAs("admin", "admin@example.com");
    const payment = await Payment.create({
      appointmentId: new mongoose.Types.ObjectId(),
      method: "cash",
      status: "paid",
      amount: 300,
      currency: "EGP",
    });

    const badAmount = await admin
      .patch(`/api/admin/payments/${String(payment._id)}`)
      .send({ amount: -1 });
    expect(badAmount.status).toBe(400);
    expect(badAmount.body.error.code).toBe("VALIDATION_ERROR");

    const missing = await admin
      .patch(`/api/admin/payments/${String(new mongoose.Types.ObjectId())}`)
      .send({ amount: 350 });
    expect(missing.status).toBe(404);
  });

  it("rejects refund retry for unpaid pending online payment", async () => {
    const appointment = await Appointment.create({
      code: "ABCDEFGK",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: new Date("2026-12-02T09:00:00.000Z"),
      endsAt: new Date("2026-12-02T09:30:00.000Z"),
      status: "confirmed",
      paymentMethod: "online",
      paymentStatus: "pending",
    });
    const payment = await Payment.create({
      appointmentId: appointment._id,
      method: "online",
      status: "pending",
      amount: 300,
      currency: "EGP",
    });

    const admin = await loginAs("admin", "admin-pending@example.com");
    const res = await admin.post(
      `/api/admin/payments/${String(payment._id)}/refund/retry`,
    );

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("REFUND_NOT_POSSIBLE");
  });

  it("retries a failed online refund", async () => {
    const createRefund = vi
      .fn()
      .mockResolvedValue({ id: "re_retry_123", status: "pending" });
    setStripeGateway({
      createCheckoutSession: vi.fn(),
      retrieveCheckoutSession: vi.fn(),
      createRefund,
      constructWebhookEvent: vi.fn() as never,
    });

    const appointment = await Appointment.create({
      code: "ABCDEFGJ",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: new Date("2026-12-02T09:00:00.000Z"),
      endsAt: new Date("2026-12-02T09:30:00.000Z"),
      status: "cancelled",
      paymentMethod: "online",
      paymentStatus: "refund_pending",
    });
    const payment = await Payment.create({
      appointmentId: appointment._id,
      method: "online",
      status: "paid",
      amount: 300,
      currency: "EGP",
      stripePaymentIntentId: "pi_retry_123",
      refundError: "REFUND_FAILED",
    });

    const admin = await loginAs("admin", "admin2@example.com");
    const res = await admin.post(
      `/api/admin/payments/${String(payment._id)}/refund/retry`,
    );

    expect(res.status).toBe(200);
    expect(res.body.payment.status).toBe("refund_pending");
    expect(res.body.payment.refundError).toBeNull();
    expect(createRefund).toHaveBeenCalledWith({
      paymentIntentId: "pi_retry_123",
    });
  });
});
