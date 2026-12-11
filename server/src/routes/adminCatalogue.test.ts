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
import mongoose, { Types } from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { env } from "../config/env.js";
import { Appointment } from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import { Payment } from "../models/Payment.js";
import { Specialty } from "../models/Specialty.js";
import { User, UserRole } from "../models/User.js";
import { setStripeGateway } from "../integrations/stripeClient.js";

const PASSWORD = "StrongPass123";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const IMAGE_BASE_URL = "https://images.example.com/library/";
const originalImageBaseUrl = env.DOCTOR_IMAGE_BASE_URL;

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;
let doctorId: string;
let specialtyId: string;

function inHours(hours: number): Date {
  return new Date(Date.now() + hours * HOUR_MS);
}

async function loginAs(
  role: UserRole,
  email: string,
): Promise<ReturnType<typeof request.agent>> {
  await User.create({
    name: "مستخدم",
    email,
    role,
    passwordHash: await bcrypt.hash(PASSWORD, 10),
  });
  const agent = request.agent(api);
  await agent.post("/api/auth/login").send({ email, password: PASSWORD });
  return agent;
}

async function seedDoctor(overrides: Record<string, unknown> = {}) {
  const specialty =
    (await Specialty.findOne({ nameAr: "أطفال" })) ??
    (await Specialty.create({ nameAr: "أطفال" }));
  specialtyId = String(specialty._id);
  const doctor = await Doctor.create({
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    specialty: specialty._id,
    yearsOfExperience: 8,
    consultationFee: 300,
    weeklySchedule: [],
    ...overrides,
  });
  doctorId = String(doctor._id);
  return doctor;
}

type Method = "get" | "post" | "patch" | "put" | "delete";

async function send(
  agent: ReturnType<typeof request.agent>,
  method: Method,
  path: string,
): Promise<number> {
  const calls = {
    get: () => agent.get(path),
    post: () => agent.post(path),
    patch: () => agent.patch(path),
    put: () => agent.put(path),
    delete: () => agent.delete(path),
  };
  const response = await calls[method]();
  return response.status;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Appointment.init();
  await Payment.init();
  await Doctor.init();
});

afterAll(async () => {
  env.DOCTOR_IMAGE_BASE_URL = originalImageBaseUrl;
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  env.DOCTOR_IMAGE_BASE_URL = IMAGE_BASE_URL;
  await User.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Appointment.deleteMany({});
  await Payment.deleteMany({});
  api = createApp();
});

afterEach(() => {
  setStripeGateway(null);
});

describe("admin doctor catalogue", () => {
  it("lists active and inactive doctors", async () => {
    await seedDoctor();
    await seedDoctor({ nameAr: "د. أحمد سامي", isActive: false });

    const admin = await loginAs("admin", "admin@example.com");
    const res = await admin.get("/api/admin/doctors");

    expect(res.status).toBe(200);
    expect(res.body.doctors).toHaveLength(2);
    expect(res.body.doctors[0].isActive).toBe(true);
    expect(res.body.doctors[1].isActive).toBe(false);
    expect(res.body.doctors[0].specialty.nameAr).toBe("أطفال");
  });

  it("creates a doctor with a validated schedule", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.post("/api/admin/doctors").send({
      nameAr: "د. سلمى فؤاد",
      titleAr: "أخصائية جلدية",
      specialtyId,
      yearsOfExperience: 5,
      consultationFee: 250,
      weeklySchedule: [
        { dayOfWeek: 3, startTime: "10:00", endTime: "14:00" },
        { dayOfWeek: 1, startTime: "09:00", endTime: "12:30" },
      ],
    });

    expect(res.status).toBe(201);
    expect(res.body.doctor.hasAccount).toBe(false);
    expect(res.body.doctor.isActive).toBe(true);
    expect(res.body.doctor.weeklySchedule).toEqual([
      { dayOfWeek: 1, startTime: "09:00", endTime: "12:30" },
      { dayOfWeek: 3, startTime: "10:00", endTime: "14:00" },
    ]);

    const stored = await Doctor.find({ nameAr: "د. سلمى فؤاد" });
    expect(stored).toHaveLength(1);
  });

  it("rejects invalid doctor payloads with a field map", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.post("/api/admin/doctors").send({
      nameAr: "أ",
      yearsOfExperience: -1,
      consultationFee: 0,
      specialtyId: "invalid",
      weeklySchedule: [{ dayOfWeek: 1, startTime: "09:15", endTime: "10:00" }],
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields.nameAr).toBeTruthy();
    expect(res.body.error.fields.titleAr).toBeTruthy();
    expect(res.body.error.fields.yearsOfExperience).toBeTruthy();
    expect(res.body.error.fields.consultationFee).toBeTruthy();
    expect(res.body.error.fields.specialtyId).toBeTruthy();
    expect(res.body.error.fields["weeklySchedule[0].startTime"]).toBeTruthy();
  });

  it("updates doctor details", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin
      .patch(`/api/admin/doctors/${doctorId}`)
      .send({ consultationFee: 450, bioAr: "نبذة محدثة عن الطبيب" });

    expect(res.status).toBe(200);
    expect(res.body.doctor.consultationFee).toBe(450);
    expect(res.body.doctor.bioAr).toBe("نبذة محدثة عن الطبيب");

    const invalid = await admin
      .patch(`/api/admin/doctors/${doctorId}`)
      .send({ yearsOfExperience: 99 });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.fields.yearsOfExperience).toBeTruthy();
  });

  it("sets, replaces and clears an allowlisted image reference", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const created = await admin.post("/api/admin/doctors").send({
      nameAr: "د. ليلى حسن",
      titleAr: "أخصائية جلدية",
      specialtyId,
      yearsOfExperience: 4,
      consultationFee: 200,
      imageReference: "doctor-1.png",
    });

    expect(created.status).toBe(201);
    expect(created.body.doctor.imageUrl).toBe(
      `/api/doctors/${created.body.doctor.id}/image`,
    );
    const doctorId = created.body.doctor.id as string;
    expect((await Doctor.findById(doctorId))?.imageReference).toBe(
      "doctor-1.png",
    );

    const replaced = await admin.patch(`/api/admin/doctors/${doctorId}`).send({
      imageReference: "https://images.example.com/library/doctor-2.png",
    });
    expect(replaced.status).toBe(200);
    expect((await Doctor.findById(doctorId))?.imageReference).toBe(
      "https://images.example.com/library/doctor-2.png",
    );

    const cleared = await admin
      .patch(`/api/admin/doctors/${doctorId}`)
      .send({ imageReference: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.doctor.imageUrl).toBeNull();
    expect((await Doctor.findById(doctorId))?.imageReference).toBeNull();
  });

  it("rejects image references outside the allowlist", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    for (const imageReference of [
      "https://evil.example.com/doctor.png",
      "//evil.example.com/doctor.png",
      42,
    ]) {
      const res = await admin
        .patch(`/api/admin/doctors/${doctorId}`)
        .send({ imageReference });
      expect(res.status).toBe(400);
      expect(res.body.error.fields.imageReference).toBeTruthy();
    }

    expect((await Doctor.findById(doctorId))?.imageReference).toBeNull();
  });

  it("replaces the weekly schedule and rejects invalid entries", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const ok = await admin.put(`/api/admin/doctors/${doctorId}/schedule`).send({
      weeklySchedule: [
        { dayOfWeek: 5, startTime: "16:00", endTime: "20:00" },
        { dayOfWeek: 2, startTime: "08:30", endTime: "12:00" },
      ],
    });
    expect(ok.status).toBe(200);
    expect(ok.body.doctor.weeklySchedule).toEqual([
      { dayOfWeek: 2, startTime: "08:30", endTime: "12:00" },
      { dayOfWeek: 5, startTime: "16:00", endTime: "20:00" },
    ]);

    const boundary = await admin
      .put(`/api/admin/doctors/${doctorId}/schedule`)
      .send({
        weeklySchedule: [
          { dayOfWeek: 1, startTime: "09:10", endTime: "10:00" },
        ],
      });
    expect(boundary.status).toBe(400);
    expect(
      boundary.body.error.fields["weeklySchedule[0].startTime"],
    ).toBeTruthy();
    expect(boundary.body.error.fields["weeklySchedule[0].endTime"]).toBeFalsy();

    const reversed = await admin
      .put(`/api/admin/doctors/${doctorId}/schedule`)
      .send({
        weeklySchedule: [
          { dayOfWeek: 1, startTime: "12:00", endTime: "09:00" },
        ],
      });
    expect(reversed.status).toBe(400);
    expect(
      reversed.body.error.fields["weeklySchedule[0].endTime"],
    ).toBeTruthy();

    const duplicate = await admin
      .put(`/api/admin/doctors/${doctorId}/schedule`)
      .send({
        weeklySchedule: [
          { dayOfWeek: 1, startTime: "09:00", endTime: "10:00" },
          { dayOfWeek: 1, startTime: "11:00", endTime: "12:00" },
        ],
      });
    expect(duplicate.status).toBe(400);
    expect(
      duplicate.body.error.fields["weeklySchedule[1].dayOfWeek"],
    ).toBeTruthy();

    for (const weeklySchedule of [undefined, "09:00-12:00", {}]) {
      const malformed = await admin
        .put(`/api/admin/doctors/${doctorId}/schedule`)
        .send({ weeklySchedule });
      expect(malformed.status).toBe(400);
      expect(malformed.body.error.fields.weeklySchedule).toBeTruthy();
    }
  });

  it("soft-deletes a doctor without future appointments", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.delete(`/api/admin/doctors/${doctorId}`);

    expect(res.status).toBe(200);
    expect(res.body.doctor.isActive).toBe(false);
    expect(await Doctor.exists({ _id: doctorId })).toBeTruthy();
  });

  it("refuses to delete a doctor with future appointments", async () => {
    await seedDoctor();
    await Appointment.create({
      code: "FUTURE01",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: inHours(72),
      endsAt: new Date(inHours(72).getTime() + 30 * 60 * 1000),
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "pending",
    });
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.delete(`/api/admin/doctors/${doctorId}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("HAS_FUTURE_APPOINTMENTS");
    const doctor = await Doctor.findById(doctorId);
    expect(doctor?.isActive).toBe(true);
  });

  it("reactivates a soft-deleted doctor and rejects a non-boolean isActive", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const deleted = await admin.delete(`/api/admin/doctors/${doctorId}`);
    expect(deleted.body.doctor.isActive).toBe(false);

    const invalid = await admin
      .patch(`/api/admin/doctors/${doctorId}`)
      .send({ isActive: "yes" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.fields.isActive).toBeTruthy();

    const res = await admin
      .patch(`/api/admin/doctors/${doctorId}`)
      .send({ isActive: true });
    expect(res.status).toBe(200);
    expect(res.body.doctor.isActive).toBe(true);
    expect((await Doctor.findById(doctorId))?.isActive).toBe(true);
  });

  it("permanently deletes a doctor without history, including its login account", async () => {
    const doctorUser = await User.create({
      name: "د. مريم أحمد",
      email: "doctor-login@example.com",
      passwordHash: await bcrypt.hash(PASSWORD, 10),
      role: "doctor",
    });
    await seedDoctor({ userId: doctorUser._id, isActive: false });
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.delete(`/api/admin/doctors/${doctorId}/permanent`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(doctorId);
    expect(await Doctor.exists({ _id: doctorId })).toBeFalsy();
    expect(await User.exists({ _id: doctorUser._id })).toBeFalsy();
  });

  it("refuses permanent deletion of a doctor with appointment history", async () => {
    await seedDoctor();
    await Appointment.create({
      code: "PAST0001",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: new Date(Date.now() - DAY_MS),
      endsAt: new Date(Date.now() - DAY_MS + 30 * 60 * 1000),
      status: "cancelled",
      paymentMethod: "cash",
      paymentStatus: "pending",
    });
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.delete(`/api/admin/doctors/${doctorId}/permanent`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("HAS_DOCTOR_HISTORY");
    expect(await Doctor.exists({ _id: doctorId })).toBeTruthy();
  });
});

describe("admin appointments", () => {
  async function seedAppointments() {
    await seedDoctor();
    await Appointment.create([
      {
        code: "CASH0001",
        doctor: doctorId,
        patientName: "مريض أول",
        patientPhone: "01012345678",
        startsAt: inHours(24),
        endsAt: new Date(inHours(24).getTime() + 30 * 60 * 1000),
        status: "confirmed",
        paymentMethod: "cash",
        paymentStatus: "paid",
      },
      {
        code: "ONLN0001",
        doctor: doctorId,
        patientName: "مريض ثانٍ",
        patientPhone: "01198765432",
        startsAt: inHours(48),
        endsAt: new Date(inHours(48).getTime() + 30 * 60 * 1000),
        status: "confirmed",
        paymentMethod: "online",
        paymentStatus: "pending",
      },
      {
        code: "CNCL0001",
        doctor: doctorId,
        patientName: "مريض ثالث",
        patientPhone: "01234567890",
        startsAt: new Date(Date.now() - DAY_MS),
        endsAt: new Date(Date.now() - DAY_MS + 30 * 60 * 1000),
        status: "cancelled",
        paymentMethod: "online",
        paymentStatus: "paid",
        cancelledBy: "patient",
        cancelledAt: new Date(),
      },
    ]);
  }

  it("lists appointments with filters and pagination", async () => {
    await seedAppointments();
    const admin = await loginAs("admin", "admin@example.com");

    const all = await admin.get("/api/admin/appointments");
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.items.map((item: { code: string }) => item.code)).toEqual([
      "ONLN0001",
      "CASH0001",
      "CNCL0001",
    ]);
    expect(all.body.items[0].doctor.nameAr).toBe("د. مريم أحمد");

    const cancelled = await admin.get(
      "/api/admin/appointments?status=cancelled",
    );
    expect(cancelled.body.total).toBe(1);
    expect(cancelled.body.items[0].code).toBe("CNCL0001");

    const online = await admin.get(
      "/api/admin/appointments?paymentMethod=online",
    );
    expect(online.body.total).toBe(2);

    const paged = await admin.get("/api/admin/appointments?page=2&pageSize=1");
    expect(paged.body.total).toBe(3);
    expect(paged.body.items).toHaveLength(1);
    expect(paged.body.items[0].code).toBe("CASH0001");

    const byCode = await admin.get("/api/admin/appointments?q=CNCL0001");
    expect(byCode.body.total).toBe(1);
  });

  it("cancels an appointment inside the patient cancel window", async () => {
    await seedDoctor();
    const appointment = await Appointment.create({
      code: "SOON0001",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: inHours(0.5),
      endsAt: new Date(Date.now() + 0.5 * HOUR_MS + 30 * 60 * 1000),
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "pending",
    });
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.post(
      `/api/admin/appointments/${String(appointment._id)}/cancel`,
    );

    expect(res.status).toBe(200);
    expect(res.body.appointment.status).toBe("cancelled");
    expect(res.body.appointment.cancelledBy).toBe("admin");
    expect(res.body.appointment.canCancel).toBe(false);
  });

  it("triggers a refund when cancelling a paid online appointment", async () => {
    const createRefund = vi
      .fn()
      .mockResolvedValue({ id: "re_admin_123", status: "pending" });
    setStripeGateway({
      createCheckoutSession: vi.fn(),
      retrieveCheckoutSession: vi.fn(),
      createRefund,
      constructWebhookEvent: vi.fn() as never,
    });

    await seedDoctor();
    const appointment = await Appointment.create({
      code: "PAID0001",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: inHours(1),
      endsAt: new Date(Date.now() + HOUR_MS + 30 * 60 * 1000),
      status: "confirmed",
      paymentMethod: "online",
      paymentStatus: "paid",
    });
    const payment = await Payment.create({
      appointmentId: appointment._id,
      method: "online",
      status: "paid",
      amount: 300,
      currency: "EGP",
      stripePaymentIntentId: "pi_admin_cancel",
      paidAt: new Date(),
    });
    const admin = await loginAs("admin", "admin@example.com");

    const res = await admin.post(
      `/api/admin/appointments/${String(appointment._id)}/cancel`,
    );

    expect(res.status).toBe(200);
    expect(res.body.appointment.paymentStatus).toBe("refund_pending");
    expect(createRefund).toHaveBeenCalledWith({
      paymentIntentId: "pi_admin_cancel",
    });
    const storedPayment = await Payment.findById(payment._id);
    expect(storedPayment?.status).toBe("refund_pending");
  });

  it("returns 404 for an unknown appointment", async () => {
    await seedDoctor();
    const admin = await loginAs("admin", "admin@example.com");

    const random = new Types.ObjectId().toString();
    const invalid = await admin.post(
      "/api/admin/appointments/not-an-id/cancel",
    );
    expect(invalid.status).toBe(404);

    const missing = await admin.post(
      `/api/admin/appointments/${random}/cancel`,
    );
    expect(missing.status).toBe(404);
  });
});

describe("admin route guards", () => {
  it("rejects unauthenticated and non-admin callers on every admin route", async () => {
    await seedDoctor();
    const appointment = await Appointment.create({
      code: "GUARD001",
      doctor: doctorId,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: inHours(24),
      endsAt: new Date(inHours(24).getTime() + 30 * 60 * 1000),
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "pending",
    });
    const appointmentId = String(appointment._id);
    const routes: Array<[Method, string]> = [
      ["get", "/api/admin/doctors"],
      ["post", "/api/admin/doctors"],
      ["patch", `/api/admin/doctors/${doctorId}`],
      ["put", `/api/admin/doctors/${doctorId}/schedule`],
      ["delete", `/api/admin/doctors/${doctorId}`],
      ["delete", `/api/admin/doctors/${doctorId}/permanent`],
      ["get", "/api/admin/appointments"],
      ["post", `/api/admin/appointments/${appointmentId}/cancel`],
    ];

    const anonymous = request.agent(api);
    for (const [method, path] of routes) {
      expect(await send(anonymous, method, path)).toBe(401);
    }

    for (const role of ["employee", "doctor", "patient"] as const) {
      const agent = await loginAs(role, `${role}@example.com`);
      for (const [method, path] of routes) {
        expect(await send(agent, method, path)).toBe(403);
      }
    }
  });
});
