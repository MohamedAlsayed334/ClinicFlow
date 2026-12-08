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
import { Doctor, IWeeklyScheduleEntry } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";
import { User } from "../models/User.js";

const NOW = new Date("2026-12-01T08:00:00.000Z");
const SLOT = "2026-12-02T09:00:00.000Z";
const ALL_DAYS: IWeeklyScheduleEntry[] = Array.from(
  { length: 7 },
  (_, dayOfWeek) => ({
    dayOfWeek,
    startTime: "10:00",
    endTime: "18:00",
  }),
);

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;
let doctorId: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Appointment.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  await Appointment.deleteMany({});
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
    weeklySchedule: ALL_DAYS,
  });
  doctorId = String(doctor._id);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("POST /api/appointments", () => {
  it("books an exact generated slot and returns an eight-character code", async () => {
    const res = await request(api).post("/api/appointments").send({
      doctorId,
      startsAt: SLOT,
      patientName: "مريض الحجز",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    });

    expect(res.status).toBe(201);
    expect(res.body.appointment).toMatchObject({
      code: expect.stringMatching(/^[A-HJ-NP-Z2-9]{8}$/),
      status: "confirmed",
      paymentStatus: "pending",
      paymentMethod: "cash",
      patientName: "مريض الحجز",
      patientPhone: "01012345678",
      startsAt: SLOT,
      canCancel: true,
      checkedInAt: null,
    });
    expect(res.body.canCancel).toBe(true);
  });

  it("returns 400 VALIDATION_ERROR with field messages for invalid input", async () => {
    const res = await request(api).post("/api/appointments").send({
      doctorId: "not-an-id",
      startsAt: "not-a-date",
      patientName: "س",
      patientPhone: "123",
      paymentMethod: "card",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("doctorId");
    expect(res.body.error.fields).toHaveProperty("startsAt");
    expect(res.body.error.fields).toHaveProperty("patientName");
    expect(res.body.error.fields).toHaveProperty("patientPhone");
    expect(res.body.error.fields).toHaveProperty("paymentMethod");
  });

  it("rejects a time that is not an exact generated slot", async () => {
    const res = await request(api).post("/api/appointments").send({
      doctorId,
      startsAt: "2026-12-02T09:05:00.000Z",
      patientName: "مريض الحجز",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty("startsAt");
  });

  it("returns 404 NOT_FOUND for an unknown doctor", async () => {
    const res = await request(api)
      .post("/api/appointments")
      .send({
        doctorId: String(new mongoose.Types.ObjectId()),
        startsAt: SLOT,
        patientName: "مريض الحجز",
        patientPhone: "01012345678",
        paymentMethod: "cash",
      });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("allows only one of two concurrent bookings for the same slot", async () => {
    const payload = {
      doctorId,
      startsAt: SLOT,
      patientName: "مريض الحجز",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    };

    const results = await Promise.all([
      request(api).post("/api/appointments").send(payload),
      request(api).post("/api/appointments").send(payload),
    ]);

    const statuses = results.map((result) => result.status).sort();
    const rejected = results.find((result) => result.status === 409);
    expect(statuses).toEqual([201, 409]);
    expect(rejected?.body.error.code).toBe("SLOT_TAKEN");
    expect(await Appointment.countDocuments({ startsAt: new Date(SLOT) })).toBe(
      1,
    );
  });

  it("rejects authenticated staff who try to book", async () => {
    const agent = await loginStaff("staff@example.com", "employee");

    const res = await agent.post("/api/appointments").send({
      doctorId,
      startsAt: SLOT,
      patientName: "مريض الحجز",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });
});

async function bookFixture(): Promise<string> {
  const res = await request(api).post("/api/appointments").send({
    doctorId,
    startsAt: SLOT,
    patientName: "مريض الحجز",
    patientPhone: "01012345678",
    paymentMethod: "cash",
  });
  return res.body.appointment.code as string;
}

async function appointmentAt(startsAt: string, code: string) {
  return Appointment.create({
    code,
    doctor: doctorId,
    patientName: "مريض الحجز",
    patientPhone: "01012345678",
    paymentMethod: "cash",
    startsAt: new Date(startsAt),
    endsAt: new Date(new Date(startsAt).getTime() + 30 * 60 * 1000),
  });
}

async function appointmentForUser(
  startsAt: string,
  code: string,
  userId: string,
) {
  return Appointment.create({
    code,
    doctor: doctorId,
    user: userId,
    patientName: "مريض الحساب",
    patientPhone: "01012345678",
    paymentMethod: "cash",
    startsAt: new Date(startsAt),
    endsAt: new Date(new Date(startsAt).getTime() + 30 * 60 * 1000),
  });
}

async function loginPatient(email = "patient@example.com") {
  await request(api).post("/api/auth/register").send({
    name: "مريض الحساب",
    email,
    password: "StrongPass123",
  });
  const agent = request.agent(api);
  await agent
    .post("/api/auth/login")
    .send({ email, password: "StrongPass123" });
  return agent;
}

async function loginStaff(
  email: string,
  role: "doctor" | "employee" | "admin",
) {
  await User.create({
    name: "موظف العيادة",
    email,
    role,
    passwordHash: await bcrypt.hash("StrongPass123", 10),
  });
  const agent = request.agent(api);
  await agent
    .post("/api/auth/login")
    .send({ email, password: "StrongPass123" });
  return agent;
}

describe("GET /api/me/appointments", () => {
  it("returns the patient's upcoming and past bookings in the required order", async () => {
    const agent = await loginPatient();
    const me = await agent.get("/api/auth/me");
    const userId = me.body.user.id as string;

    await agent.post("/api/appointments").send({
      doctorId,
      startsAt: SLOT,
      patientName: "مريض الحساب",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    });
    await Appointment.create({
      code: "FFFFFFFF",
      doctor: doctorId,
      user: userId,
      patientName: "مريض الحساب",
      patientPhone: "01012345678",
      paymentMethod: "cash",
      startsAt: new Date("2026-11-30T09:00:00.000Z"),
      endsAt: new Date("2026-11-30T09:30:00.000Z"),
    });
    await Appointment.create({
      code: "GGGGGGGG",
      doctor: doctorId,
      user: userId,
      patientName: "مريض الحساب",
      patientPhone: "01012345678",
      paymentMethod: "cash",
      startsAt: new Date("2026-11-29T09:00:00.000Z"),
      endsAt: new Date("2026-11-29T09:30:00.000Z"),
    });
    await appointmentAt("2026-12-03T09:00:00.000Z", "HHHHHHHH");

    const res = await agent.get("/api/me/appointments");

    expect(res.status).toBe(200);
    expect(
      res.body.upcoming.map((item: { code: string }) => item.code),
    ).toEqual([expect.stringMatching(/^[A-HJ-NP-Z2-9]{8}$/)]);
    expect(res.body.past.map((item: { code: string }) => item.code)).toEqual([
      "FFFFFFFF",
      "GGGGGGGG",
    ]);
  });

  it("rejects unauthenticated callers and non-patients", async () => {
    const missing = await request(api).get("/api/me/appointments");

    const agent = await loginStaff("doctor@example.com", "doctor");
    const forbidden = await agent.get("/api/me/appointments");

    expect(missing.status).toBe(401);
    expect(forbidden.status).toBe(403);
  });
});

describe("POST /api/me/appointments/:code/cancel", () => {
  it("lets a patient cancel their own distant booking", async () => {
    const agent = await loginPatient();
    const me = await agent.get("/api/auth/me");
    await appointmentForUser(SLOT, "IIIIIIII", me.body.user.id as string);

    const res = await agent.post("/api/me/appointments/IIIIIIII/cancel");

    expect(res.status).toBe(200);
    expect(res.body.appointment).toMatchObject({
      status: "cancelled",
      cancelledBy: "patient",
      cancelledAt: NOW.toISOString(),
    });
  });

  it("returns 403 for another patient's booking and 404 for an unknown code", async () => {
    const agent = await loginPatient();
    const other = await loginPatient("other@example.com");
    const otherMe = await other.get("/api/auth/me");
    await appointmentForUser(SLOT, "JJJJJJJJ", otherMe.body.user.id as string);

    const forbidden = await agent.post("/api/me/appointments/JJJJJJJJ/cancel");
    const missing = await agent.post("/api/me/appointments/ZZZZZZZZ/cancel");

    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");
    expect(missing.status).toBe(404);
  });

  it("applies the three-hour rule and requires authentication", async () => {
    const agent = await loginPatient();
    const me = await agent.get("/api/auth/me");
    await appointmentForUser(
      "2026-12-01T10:59:59.999Z",
      "KKKKKKKK",
      me.body.user.id as string,
    );

    const tooLate = await agent.post("/api/me/appointments/KKKKKKKK/cancel");
    const unauthenticated = await request(api).post(
      "/api/me/appointments/KKKKKKKK/cancel",
    );

    expect(tooLate.status).toBe(422);
    expect(tooLate.body.error.code).toBe("CANCEL_WINDOW_PASSED");
    expect(unauthenticated.status).toBe(401);
  });

  it("rejects non-patient roles", async () => {
    const agent = await loginStaff("admin@example.com", "admin");
    await appointmentForUser(
      SLOT,
      "LLLLLLLL",
      String(new mongoose.Types.ObjectId()),
    );

    const res = await agent.post("/api/me/appointments/LLLLLLLL/cancel");

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });
});

describe("POST /api/appointments/cancel", () => {
  it("cancels a distant guest booking and frees the slot", async () => {
    const code = await bookFixture();

    const cancel = await request(api).post("/api/appointments/cancel").send({
      code,
      phone: "01012345678",
    });
    expect(cancel.status).toBe(200);
    expect(cancel.body.appointment).toMatchObject({
      status: "cancelled",
      cancelledBy: "guest",
      cancelledAt: NOW.toISOString(),
      canCancel: false,
    });

    const rebook = await request(api).post("/api/appointments").send({
      doctorId,
      startsAt: SLOT,
      patientName: "مريض الحجز",
      patientPhone: "01012345678",
      paymentMethod: "cash",
    });
    expect(rebook.status).toBe(201);
  });

  it("allows cancellation exactly three hours before the slot", async () => {
    await appointmentAt("2026-12-01T11:00:00.000Z", "CCCCCCCC");

    const res = await request(api).post("/api/appointments/cancel").send({
      code: "CCCCCCCC",
      phone: "01012345678",
    });

    expect(res.status).toBe(200);
    expect(res.body.appointment.status).toBe("cancelled");
  });

  it("rejects cancellation below three hours with 422", async () => {
    await appointmentAt("2026-12-01T10:59:59.999Z", "DDDDDDDD");

    const res = await request(api).post("/api/appointments/cancel").send({
      code: "DDDDDDDD",
      phone: "01012345678",
    });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("CANCEL_WINDOW_PASSED");
  });

  it("returns the same 404 for a wrong code and a wrong phone", async () => {
    await appointmentAt(SLOT, "EEEEEEEE");

    const wrongCode = await request(api)
      .post("/api/appointments/cancel")
      .send({ code: "ZZZZZZZZ", phone: "01012345678" });
    const wrongPhone = await request(api)
      .post("/api/appointments/cancel")
      .send({ code: "EEEEEEEE", phone: "01198765432" });

    expect(wrongCode.status).toBe(404);
    expect(wrongPhone.status).toBe(404);
    expect(wrongCode.body.error).toEqual(wrongPhone.body.error);
  });

  it("validates the phone format before cancelling a booking", async () => {
    await appointmentAt(SLOT, "MMMMMMMM");

    const res = await request(api).post("/api/appointments/cancel").send({
      code: "MMMMMMMM",
      phone: "123",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("phone");
  });
});

describe("POST /api/appointments/reschedule", () => {
  it("reschedules a guest booking to another valid slot for the same doctor", async () => {
    await appointmentAt(SLOT, "RSCH0001");
    const newSlot = "2026-12-02T09:30:00.000Z"; // 11:30 Cairo, valid
    const res = await request(api).post("/api/appointments/reschedule").send({
      code: "RSCH0001",
      phone: "01012345678",
      startsAt: newSlot,
    });

    expect(res.status).toBe(200);
    expect(res.body.appointment).toMatchObject({
      code: "RSCH0001",
      status: "confirmed",
      startsAt: newSlot,
    });
    const slotsRes = await request(api)
      .get(`/api/doctors/${doctorId}/slots`)
      .query({ from: "2026-12-02", to: "2026-12-02" });
    const starts = (slotsRes.body.days ?? []).flatMap(
      (d: { slots: Array<{ startsAt: string }> }) =>
        d.slots.map((s) => s.startsAt),
    );
    expect(starts).toContain(SLOT);
    expect(starts).not.toContain(newSlot);
  });

  it("rejects reschedule within 3 hours of the appointment", async () => {
    // appointment is at 2026-12-01T10:30:00Z (12:30 Cairo), now is 10:00 Cairo same day => < 3h
    await appointmentAt("2026-12-01T10:30:00.000Z", "RSCH0002");
    const res = await request(api).post("/api/appointments/reschedule").send({
      code: "RSCH0002",
      phone: "01012345678",
      startsAt: "2026-12-02T09:30:00.000Z",
    });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("RESCHEDULE_WINDOW_PASSED");
  });

  it("rejects reschedule to a taken slot", async () => {
    await appointmentAt(SLOT, "RSCH0003");
    await appointmentAt("2026-12-02T09:30:00.000Z", "RSCH0004");
    const res = await request(api).post("/api/appointments/reschedule").send({
      code: "RSCH0003",
      phone: "01012345678",
      startsAt: "2026-12-02T09:30:00.000Z",
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SLOT_TAKEN");
  });
});

describe("GET /api/appointments/lookup", () => {
  it("returns the booking with cancellation, check-in and payment state", async () => {
    const code = await bookFixture();
    const checkedInBy = new mongoose.Types.ObjectId();
    await Appointment.updateOne({ code }, { checkedInAt: NOW, checkedInBy });

    const res = await request(api)
      .get("/api/appointments/lookup")
      .query({ code, phone: "01012345678" });

    expect(res.status).toBe(200);
    expect(res.body.appointment).toMatchObject({
      code,
      status: "confirmed",
      paymentStatus: "pending",
      checkedInAt: NOW.toISOString(),
      checkedInBy: String(checkedInBy),
      canCancel: true,
    });
  });

  it("returns the same 404 for a wrong code and a wrong phone", async () => {
    const code = await bookFixture();

    const wrongCode = await request(api)
      .get("/api/appointments/lookup")
      .query({ code: "ZZZZZZZZ", phone: "01012345678" });
    const wrongPhone = await request(api)
      .get("/api/appointments/lookup")
      .query({ code, phone: "01198765432" });

    expect(wrongCode.status).toBe(404);
    expect(wrongPhone.status).toBe(404);
    expect(wrongCode.body.error).toEqual(wrongPhone.body.error);
  });

  it("validates the phone format before looking up a booking", async () => {
    const code = await bookFixture();

    const res = await request(api)
      .get("/api/appointments/lookup")
      .query({ code, phone: "123" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("phone");
  });
});
