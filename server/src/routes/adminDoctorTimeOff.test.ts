import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { signAuthToken } from "../utils/token.js";
import { User } from "../models/User.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";
import { Doctor } from "../models/Doctor.js";
import { Appointment } from "../models/Appointment.js";

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;

async function createAdmin() {
  const user = await User.create({
    name: "أدمن",
    email: "admin@example.com",
    passwordHash: await bcrypt.hash("StrongPass123", 10),
    role: "admin",
    isActive: true,
  });
  return {
    cookie: `token=${signAuthToken({ id: String(user._id), role: "admin" })}`,
  };
}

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
  await Promise.all([
    User.deleteMany({}),
    Specialty.deleteMany({}),
    Area.deleteMany({}),
    Doctor.deleteMany({}),
    Appointment.deleteMany({}),
  ]);
  api = createApp();
});

describe("PUT /api/admin/doctors/:id/time-off", () => {
  it("returns 401 without auth and 403 for non-admin", async () => {
    const specialty = await Specialty.create({ nameAr: "باطنة" });
    const area = await Area.create({ nameAr: "مدينة نصر" });
    const doctor = await Doctor.create({
      nameAr: "د. أحمد",
      titleAr: "أخصائي",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 5,
      rating: 4.5,
      reviewCount: 10,
      consultationFee: 200,
      clinicName: "عيادة",
      clinicAddress: "عنوان",
      weeklySchedule: [],
      timeOff: [],
      isActive: true,
    });

    const unauth = await request(api)
      .put(`/api/admin/doctors/${doctor._id}/time-off`)
      .send({ timeOff: [] });
    expect(unauth.status).toBe(401);

    const employee = await User.create({
      name: "موظف",
      email: "employee@example.com",
      passwordHash: await bcrypt.hash("StrongPass123", 10),
      role: "employee",
      isActive: true,
    });
    const employeeCookie = `token=${signAuthToken({ id: String(employee._id), role: "employee" })}`;
    const forbidden = await request(api)
      .put(`/api/admin/doctors/${doctor._id}/time-off`)
      .set("Cookie", employeeCookie)
      .send({ timeOff: [] });
    expect(forbidden.status).toBe(403);
  });

  it("saves time off and blocks slots in that range", async () => {
    const admin = await createAdmin();
    const specialty = await Specialty.create({ nameAr: "باطنة" });
    const area = await Area.create({ nameAr: "مدينة نصر" });
    const doctor = await Doctor.create({
      nameAr: "د. أحمد",
      titleAr: "أخصائي",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 5,
      rating: 4.5,
      reviewCount: 10,
      consultationFee: 200,
      clinicName: "عيادة",
      clinicAddress: "عنوان",
      weeklySchedule: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        startTime: "09:00",
        endTime: "10:00",
      })),
      timeOff: [],
      isActive: true,
    });

    const res = await request(api)
      .put(`/api/admin/doctors/${doctor._id}/time-off`)
      .set("Cookie", admin.cookie)
      .send({ timeOff: [{ startDate: "2099-01-01", endDate: "2099-01-02" }] });

    expect(res.status).toBe(200);
    expect(res.body.doctor.timeOff).toEqual([
      { startDate: "2099-01-01", endDate: "2099-01-02" },
    ]);
  });

  it("returns 409 when confirmed appointments exist in the range", async () => {
    const admin = await createAdmin();
    const specialty = await Specialty.create({ nameAr: "جلدية" });
    const area = await Area.create({ nameAr: "المعادي" });
    const doctor = await Doctor.create({
      nameAr: "د. سارة",
      titleAr: "أخصائية",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 6,
      rating: 4.7,
      reviewCount: 20,
      consultationFee: 250,
      clinicName: "عيادة",
      clinicAddress: "عنوان",
      weeklySchedule: [],
      timeOff: [],
      isActive: true,
    });
    await Appointment.create({
      code: "TIMEOFF1",
      doctor: doctor._id,
      patientName: "مريض",
      patientPhone: "01012345678",
      startsAt: new Date("2099-05-10T09:00:00.000Z"),
      endsAt: new Date("2099-05-10T09:30:00.000Z"),
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "pending",
    });

    const res = await request(api)
      .put(`/api/admin/doctors/${doctor._id}/time-off`)
      .set("Cookie", admin.cookie)
      .send({ timeOff: [{ startDate: "2099-05-10", endDate: "2099-05-10" }] });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TIME_OFF_CONFLICT");
  });

  it("blocks slot generation for dates inside time off", async () => {
    const admin = await createAdmin();
    const specialty = await Specialty.create({ nameAr: "أنف وأذن" });
    const area = await Area.create({ nameAr: "الدقي" });
    const doctor = await Doctor.create({
      nameAr: "د. كريم",
      titleAr: "أخصائي",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 4,
      rating: 4.2,
      reviewCount: 5,
      consultationFee: 150,
      clinicName: "عيادة",
      clinicAddress: "عنوان",
      weeklySchedule: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        startTime: "09:00",
        endTime: "10:00",
      })),
      timeOff: [],
      isActive: true,
    });

    // block a wide range covering the whole horizon
    const save = await request(api)
      .put(`/api/admin/doctors/${doctor._id}/time-off`)
      .set("Cookie", admin.cookie)
      .send({ timeOff: [{ startDate: "2000-01-01", endDate: "2099-12-31" }] });
    expect(save.status).toBe(200);

    const slots = await request(api).get(`/api/doctors/${doctor._id}/slots`);
    expect(slots.status).toBe(200);
    expect(slots.body.days).toEqual([]);
  });

  it("rejects booking a slot inside time off", async () => {
    const admin = await createAdmin();
    const specialty = await Specialty.create({ nameAr: "قلب" });
    const area = await Area.create({ nameAr: "المنيل" });
    const doctor = await Doctor.create({
      nameAr: "د. هدى",
      titleAr: "أخصائية",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 8,
      rating: 4.9,
      reviewCount: 30,
      consultationFee: 300,
      clinicName: "عيادة",
      clinicAddress: "عنوان",
      weeklySchedule: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        startTime: "09:00",
        endTime: "10:00",
      })),
      timeOff: [],
      isActive: true,
    });

    // pick a real generated slot first
    const slotsRes = await request(api).get(`/api/doctors/${doctor._id}/slots`);
    expect(slotsRes.status).toBe(200);
    const slot = slotsRes.body.days[0].slots[0].startsAt as string;
    const day = slot.slice(0, 10); // YYYY-MM-DD

    const save = await request(api)
      .put(`/api/admin/doctors/${doctor._id}/time-off`)
      .set("Cookie", admin.cookie)
      .send({ timeOff: [{ startDate: day, endDate: day }] });
    expect(save.status).toBe(200);

    const book = await request(api)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: slot,
        patientName: "مريض اختبار",
        patientPhone: "01012345678",
        paymentMethod: "cash",
      });
    expect(book.status).toBe(400);
    expect(book.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects booking a slot inside time off via reschedule", async () => {
    const admin = await createAdmin();
    const specialty = await Specialty.create({ nameAr: "عظام" });
    const area = await Area.create({ nameAr: "الهرم" });
    const doctor = await Doctor.create({
      nameAr: "د. عمر",
      titleAr: "أخصائي",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 9,
      rating: 4.6,
      reviewCount: 12,
      consultationFee: 250,
      clinicName: "عيادة",
      clinicAddress: "عنوان",
      weeklySchedule: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        startTime: "09:00",
        endTime: "11:00",
      })),
      timeOff: [],
      isActive: true,
    });

    const slotsRes = await request(api).get(`/api/doctors/${doctor._id}/slots`);
    expect(slotsRes.status).toBe(200);
    // pick slots at least 4 hours in the future to satisfy reschedule window, on different days
    const minMs = Date.now() + 4 * 60 * 60 * 1000;
    const futureDays = (
      slotsRes.body.days as Array<{
        date: string;
        slots: Array<{ startsAt: string }>;
      }>
    )
      .map((d) => ({
        date: d.date,
        slots: d.slots
          .map((s) => s.startsAt)
          .filter((iso) => new Date(iso).getTime() >= minMs),
      }))
      .filter((d) => d.slots.length > 0);
    expect(futureDays.length).toBeGreaterThanOrEqual(2);
    const slotA = futureDays[0].slots[0] as string;
    const slotB = futureDays[1].slots[0] as string;
    const dayB = futureDays[1].date as string;

    const book = await request(api)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: slotA,
        patientName: "مريض اختبار",
        patientPhone: "01012345678",
        paymentMethod: "cash",
      });
    expect(book.status).toBe(201);
    const code = book.body.appointment.code as string;

    const save = await request(api)
      .put(`/api/admin/doctors/${doctor._id}/time-off`)
      .set("Cookie", admin.cookie)
      .send({ timeOff: [{ startDate: dayB, endDate: dayB }] });
    expect(save.status).toBe(200);

    const reschedule = await request(api)
      .post("/api/appointments/reschedule")
      .send({ code, phone: "01012345678", startsAt: slotB });
    expect(reschedule.status).toBe(400);
    expect(reschedule.body.error.code).toBe("VALIDATION_ERROR");
  });
});
