import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose, { Types } from "mongoose";
import { DateTime } from "luxon";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { User, UserRole } from "../models/User.js";
import { Doctor } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";
import { Appointment } from "../models/Appointment.js";
import { Payment } from "../models/Payment.js";

const PASSWORD = "StrongPass123";
const CONSULTATION_FEE = 300;
const PHONE = "01012345678";

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Area.deleteMany({});
  await Appointment.deleteMany({});
  await Payment.deleteMany({});
  api = createApp();
});

async function createUser(email: string, role: UserRole) {
  return User.create({
    name: "مستخدم",
    email,
    role,
    passwordHash: await bcrypt.hash(PASSWORD, 10),
  });
}

async function createDoctor(userId?: Types.ObjectId) {
  const specialty = await Specialty.create({ nameAr: "أطفال" });
  const area = await Area.create({ nameAr: "مدينة نصر" });
  return Doctor.create({
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    userId,
    specialty: specialty._id,
    area: area._id,
    yearsOfExperience: 8,
    rating: 4.8,
    reviewCount: 120,
    consultationFee: CONSULTATION_FEE,
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    weeklySchedule: [],
  });
}

function cairoAt(dayOffset: number, hour: number): Date {
  return DateTime.now()
    .setZone("Africa/Cairo")
    .startOf("day")
    .plus({ days: dayOffset, hours: hour })
    .toUTC()
    .toJSDate();
}

async function createAppointment(input: {
  doctorId: Types.ObjectId;
  code: string;
  dayOffset: number;
  hour: number;
  paymentMethod?: "cash" | "online";
  paymentStatus?: "pending" | "paid" | "refund_pending" | "refunded" | "failed";
  status?: "confirmed" | "cancelled";
  checkedInAt?: Date;
}) {
  const startsAt = cairoAt(input.dayOffset, input.hour);
  return Appointment.create({
    code: input.code,
    doctor: input.doctorId,
    patientName: "مريض الاستقبال",
    patientPhone: PHONE,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
    status: input.status ?? "confirmed",
    paymentMethod: input.paymentMethod ?? "cash",
    paymentStatus: input.paymentStatus ?? "pending",
    checkedInAt: input.checkedInAt,
  });
}

async function agentFor(email: string) {
  const agent = request.agent(api);
  await agent.post("/api/auth/login").send({ email, password: PASSWORD });
  return agent;
}

describe("GET /api/employee/appointments", () => {
  it("requires an employee or admin account", async () => {
    await createUser("employee@example.com", "employee");
    await createUser("patient@example.com", "patient");

    const unauthenticated = await request(api).get(
      "/api/employee/appointments",
    );
    const patient = await agentFor("patient@example.com").then((agent) =>
      agent.get("/api/employee/appointments"),
    );
    const employee = await agentFor("employee@example.com").then((agent) =>
      agent.get("/api/employee/appointments"),
    );

    expect(unauthenticated.status).toBe(401);
    expect(patient.status).toBe(403);
    expect(employee.status).toBe(200);
  });

  it("splits today and upcoming confirmed appointments without clinical text", async () => {
    await createUser("admin@example.com", "admin");
    const doctor = await createDoctor();
    await createAppointment({
      doctorId: doctor._id,
      code: "TODAYAAA",
      dayOffset: 0,
      hour: 9,
    });
    await createAppointment({
      doctorId: doctor._id,
      code: "LATERAAA",
      dayOffset: 2,
      hour: 11,
    });
    await createAppointment({
      doctorId: doctor._id,
      code: "CANCELAA",
      dayOffset: 1,
      hour: 11,
      status: "cancelled",
    });

    const res = await agentFor("admin@example.com").then((agent) =>
      agent.get("/api/employee/appointments"),
    );

    expect(res.status).toBe(200);
    expect(res.body.today.map((item: { code: string }) => item.code)).toEqual([
      "TODAYAAA",
    ]);
    expect(
      res.body.upcoming.map((item: { code: string }) => item.code),
    ).toEqual(["LATERAAA"]);
    const upcoming = res.body.upcoming[0];
    expect(upcoming.doctor.consultationFee).toBe(CONSULTATION_FEE);
    expect(upcoming).toMatchObject({
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "pending",
      checkedInAt: null,
    });
    expect(res.body.upcoming[0]).not.toHaveProperty("diagnosisAr");
    expect(res.body.upcoming[0]).not.toHaveProperty("notesAr");
  });
});

describe("POST /api/employee/appointments/:code/check-in", () => {
  it("checks in an unpaid patient and records who checked them in", async () => {
    const employee = await createUser("employee@example.com", "employee");
    const doctor = await createDoctor();
    await createAppointment({
      doctorId: doctor._id,
      code: "CHECKINA",
      dayOffset: 0,
      hour: 10,
    });

    const res = await agentFor("employee@example.com").then((agent) =>
      agent
        .post("/api/employee/appointments/CHECKINA/check-in")
        .send({ phone: PHONE }),
    );

    expect(res.status).toBe(200);
    expect(res.body.appointment.checkedInAt).toEqual(expect.any(String));
    expect(res.body.appointment.checkedInBy).toBe(String(employee._id));
    expect(res.body.appointment.paymentStatus).toBe("pending");

    const stored = await Appointment.findOne({ code: "CHECKINA" });
    expect(stored?.checkedInAt).toBeInstanceOf(Date);
    expect(String(stored?.checkedInBy)).toBe(String(employee._id));
  });

  it("returns the same not-found response for a wrong code and a wrong phone", async () => {
    await createUser("employee@example.com", "employee");
    const doctor = await createDoctor();
    await createAppointment({
      doctorId: doctor._id,
      code: "PARITYAA",
      dayOffset: 0,
      hour: 11,
    });

    const agent = await agentFor("employee@example.com");
    const wrongCode = await agent
      .post("/api/employee/appointments/NOTFOUND/check-in")
      .send({ phone: PHONE });
    const wrongPhone = await agent
      .post("/api/employee/appointments/PARITYAA/check-in")
      .send({ phone: "01099999999" });

    expect(wrongCode.status).toBe(404);
    expect(wrongPhone.status).toBe(404);
    expect(wrongCode.body.error.code).toBe("NOT_FOUND");
    expect(wrongPhone.body.error.code).toBe("NOT_FOUND");
    expect(wrongCode.body.error.message).toBe(wrongPhone.body.error.message);
  });

  it("rejects cancelled appointments and non-employee roles", async () => {
    const doctor = await createDoctor();
    await createUser("employee@example.com", "employee");
    await createUser("doctor@example.com", "doctor");
    await createAppointment({
      doctorId: doctor._id,
      code: "CANCELED",
      dayOffset: 0,
      hour: 12,
      status: "cancelled",
    });

    const cancelled = await agentFor("employee@example.com").then((agent) =>
      agent
        .post("/api/employee/appointments/CANCELED/check-in")
        .send({ phone: PHONE }),
    );
    const doctorRole = await agentFor("doctor@example.com").then((agent) =>
      agent
        .post("/api/employee/appointments/CANCELED/check-in")
        .send({ phone: PHONE }),
    );

    expect(cancelled.status).toBe(422);
    expect(cancelled.body.error.code).toBe("APPOINTMENT_CANCELLED");
    expect(doctorRole.status).toBe(403);
  });
});

describe("POST /api/employee/appointments/:code/payment", () => {
  it("records cash at the doctor's current fee and ignores a submitted amount", async () => {
    const employee = await createUser("employee@example.com", "employee");
    const doctor = await createDoctor();
    const appointment = await createAppointment({
      doctorId: doctor._id,
      code: "CASHAAAA",
      dayOffset: 0,
      hour: 13,
    });

    const res = await agentFor("employee@example.com").then((agent) =>
      agent
        .post("/api/employee/appointments/CASHAAAA/payment")
        .send({ phone: PHONE, amount: 50 }),
    );

    expect(res.status).toBe(200);
    expect(res.body.payment).toMatchObject({
      method: "cash",
      status: "paid",
      amount: CONSULTATION_FEE,
      currency: "EGP",
      recordedBy: String(employee._id),
    });
    expect(res.body.appointment.paymentStatus).toBe("paid");

    const stored = await Payment.findOne({ appointmentId: appointment._id });
    expect(stored?.amount).toBe(CONSULTATION_FEE);
    const updated = await Appointment.findById(appointment._id);
    expect(updated?.paymentStatus).toBe("paid");
  });

  it("refuses a second cash record, online bookings, and non-employee roles", async () => {
    await createUser("employee@example.com", "employee");
    await createUser("patient@example.com", "patient");
    const doctor = await createDoctor();
    await createAppointment({
      doctorId: doctor._id,
      code: "TWICECAS",
      dayOffset: 0,
      hour: 14,
    });
    await createAppointment({
      doctorId: doctor._id,
      code: "ONLINEBK",
      dayOffset: 0,
      hour: 15,
      paymentMethod: "online",
    });

    const agent = await agentFor("employee@example.com");
    const first = await agent
      .post("/api/employee/appointments/TWICECAS/payment")
      .send({ phone: PHONE });
    const second = await agent
      .post("/api/employee/appointments/TWICECAS/payment")
      .send({ phone: PHONE });
    const online = await agent
      .post("/api/employee/appointments/ONLINEBK/payment")
      .send({ phone: PHONE });
    const patient = await agentFor("patient@example.com").then((patientAgent) =>
      patientAgent
        .post("/api/employee/appointments/TWICECAS/payment")
        .send({ phone: PHONE }),
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("PAYMENT_ALREADY_SETTLED");
    expect(online.status).toBe(409);
    expect(online.body.error.code).toBe("INVALID_PAYMENT_METHOD");
    expect(patient.status).toBe(403);
  });

  it("allows an admin to record cash like an employee", async () => {
    await createUser("admin@example.com", "admin");
    const doctor = await createDoctor();
    await createAppointment({
      doctorId: doctor._id,
      code: "ADMINCAS",
      dayOffset: 0,
      hour: 16,
    });

    const res = await agentFor("admin@example.com").then((agent) =>
      agent
        .post("/api/employee/appointments/ADMINCAS/payment")
        .send({ phone: PHONE }),
    );

    expect(res.status).toBe(200);
    expect(res.body.payment.amount).toBe(CONSULTATION_FEE);
  });

  it("reschedules and marks no-show through the employee desk", async () => {
    await createUser("employee2@example.com", "employee");
    const specialty = await Specialty.create({ nameAr: "باطنة" });
    const area = await Area.create({ nameAr: "مصر الجديدة" });
    const doctor = await Doctor.create({
      nameAr: "د. اختبار",
      titleAr: "طبيب باطنة",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 5,
      rating: 4.5,
      reviewCount: 10,
      consultationFee: CONSULTATION_FEE,
      clinicName: "عيادة",
      clinicAddress: "عنوان",
      weeklySchedule: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        startTime: "08:00",
        endTime: "20:00",
      })),
    });
    await createAppointment({
      doctorId: doctor._id,
      code: "RESCH001",
      dayOffset: 2,
      hour: 10,
    });
    await createAppointment({
      doctorId: doctor._id,
      code: "NOSHOW01",
      dayOffset: 2,
      hour: 11,
    });

    const agent = await agentFor("employee2@example.com");
    const nextSlot = cairoAt(2, 12).toISOString();
    const reschedule = await agent
      .post("/api/employee/appointments/RESCH001/reschedule")
      .send({ code: "RESCH001", phone: PHONE, startsAt: nextSlot });
    expect(reschedule.status).toBe(200);
    expect(reschedule.body.appointment.startsAt).toBe(nextSlot);

    const noShow = await agent
      .post("/api/employee/appointments/NOSHOW01/no-show")
      .send({ code: "NOSHOW01", phone: PHONE });
    expect(noShow.status).toBe(200);
    expect(noShow.body.appointment.status).toBe("no_show");

    const checkIn = await agent
      .post("/api/employee/appointments/NOSHOW01/check-in")
      .send({ code: "NOSHOW01", phone: PHONE });
    expect(checkIn.status).toBe(422);
  });
});
