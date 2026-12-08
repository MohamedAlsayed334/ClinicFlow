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
});
