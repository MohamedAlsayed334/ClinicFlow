import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { DateTime } from "luxon";
import { createApp } from "../app.js";
import { signAuthToken } from "../utils/token.js";
import { User } from "../models/User.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";
import { Doctor } from "../models/Doctor.js";
import { Appointment } from "../models/Appointment.js";
import { Payment } from "../models/Payment.js";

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
    Payment.deleteMany({}),
  ]);
  api = createApp();
});

describe("GET /api/admin/metrics", () => {
  it("returns 401 without auth and 403 for non-admin", async () => {
    const unauth = await request(api).get("/api/admin/metrics");
    expect(unauth.status).toBe(401);

    const employee = await User.create({
      name: "موظف",
      email: "employee@example.com",
      passwordHash: await bcrypt.hash("StrongPass123", 10),
      role: "employee",
      isActive: true,
    });
    const cookie = `token=${signAuthToken({ id: String(employee._id), role: "employee" })}`;
    const forbidden = await request(api)
      .get("/api/admin/metrics")
      .set("Cookie", cookie);
    expect(forbidden.status).toBe(403);
  });

  it("returns today per-doctor counts, today collections, and 30-day rates", async () => {
    const admin = await createAdmin();
    const specialty = await Specialty.create({ nameAr: "باطنة" });
    const area = await Area.create({ nameAr: "مدينة نصر" });
    const doctorA = await Doctor.create({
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
    const doctorB = await Doctor.create({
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

    const now = DateTime.now().setZone("Africa/Cairo");
    const todayMorning = now
      .startOf("day")
      .plus({ hours: 10 })
      .toUTC()
      .toJSDate();
    const todayAfternoon = now
      .startOf("day")
      .plus({ hours: 12 })
      .toUTC()
      .toJSDate();
    const yesterday = now
      .startOf("day")
      .minus({ days: 1 })
      .plus({ hours: 10 })
      .toUTC()
      .toJSDate();
    const old = now
      .startOf("day")
      .minus({ days: 40 })
      .plus({ hours: 10 })
      .toUTC()
      .toJSDate();

    const apptA1 = await Appointment.create({
      code: "METRIC01",
      doctor: doctorA._id,
      patientName: "مريض 1",
      patientPhone: "01012345678",
      startsAt: todayMorning,
      endsAt: new Date(todayMorning.getTime() + 30 * 60 * 1000),
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "paid",
      checkedInAt: todayMorning,
    });
    await Appointment.create({
      code: "METRIC02",
      doctor: doctorA._id,
      patientName: "مريض 2",
      patientPhone: "01012345679",
      startsAt: todayAfternoon,
      endsAt: new Date(todayAfternoon.getTime() + 30 * 60 * 1000),
      status: "cancelled",
      paymentMethod: "cash",
      paymentStatus: "pending",
    });
    const apptB1 = await Appointment.create({
      code: "METRIC03",
      doctor: doctorB._id,
      patientName: "مريض 3",
      patientPhone: "01012345680",
      startsAt: todayMorning,
      endsAt: new Date(todayMorning.getTime() + 30 * 60 * 1000),
      status: "no_show",
      paymentMethod: "online",
      paymentStatus: "paid",
    });
    // yesterday (within 30 days) - attended
    await Appointment.create({
      code: "METRIC04",
      doctor: doctorA._id,
      patientName: "مريض 4",
      patientPhone: "01012345681",
      startsAt: yesterday,
      endsAt: new Date(yesterday.getTime() + 30 * 60 * 1000),
      status: "confirmed",
      paymentMethod: "cash",
      paymentStatus: "paid",
      checkedInAt: yesterday,
    });
    // old (outside 30 days) should not affect 30-day rates
    await Appointment.create({
      code: "METRIC05",
      doctor: doctorA._id,
      patientName: "مريض 5",
      patientPhone: "01012345682",
      startsAt: old,
      endsAt: new Date(old.getTime() + 30 * 60 * 1000),
      status: "cancelled",
      paymentMethod: "cash",
      paymentStatus: "pending",
    });

    await Payment.create({
      appointmentId: apptA1._id,
      method: "cash",
      status: "paid",
      amount: 200,
      currency: "EGP",
      paidAt: todayMorning,
    });
    await Payment.create({
      appointmentId: apptB1._id,
      method: "online",
      status: "paid",
      amount: 250,
      currency: "EGP",
      paidAt: todayAfternoon,
    });
    await Payment.create({
      appointmentId: apptB1._id,
      method: "online",
      status: "refunded",
      amount: 250,
      currency: "EGP",
      paidAt: todayAfternoon,
      refundedAt: todayAfternoon,
    });
    // payment outside today should not count
    await Payment.create({
      appointmentId: apptA1._id,
      method: "cash",
      status: "paid",
      amount: 999,
      currency: "EGP",
      paidAt: yesterday,
    });

    const res = await request(api)
      .get("/api/admin/metrics")
      .set("Cookie", admin.cookie);
    expect(res.status).toBe(200);
    const metrics = res.body.metrics;

    expect(metrics.today.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(metrics.today.totals).toEqual({
      appointments: 3,
      confirmed: 1,
      cancelled: 1,
      noShow: 1,
      checkedIn: 1,
    });

    const perDoctor = metrics.today.perDoctor as Array<{
      nameAr: string;
      total: number;
      checkedIn: number;
      noShow: number;
      cancelled: number;
    }>;
    const a = perDoctor.find((d) => d.nameAr === "د. أحمد");
    const b = perDoctor.find((d) => d.nameAr === "د. سارة");
    expect(a).toMatchObject({
      total: 2,
      checkedIn: 1,
      cancelled: 1,
      noShow: 0,
    });
    expect(b).toMatchObject({
      total: 1,
      checkedIn: 0,
      cancelled: 0,
      noShow: 1,
    });

    expect(metrics.collectionsToday).toMatchObject({
      cashPaid: 200,
      onlinePaid: 250,
      refunds: 250,
      net: 200,
    });

    // last 30 days includes today(3) + yesterday(1) = 4, excludes old
    expect(metrics.last30Days.totals).toMatchObject({
      appointments: 4,
      attended: 2,
      cancelled: 1,
      noShow: 1,
    });
    expect(metrics.last30Days.attendanceRate).toBe(50);
    expect(metrics.last30Days.cancellationRate).toBe(25);
    expect(metrics.last30Days.noShowRate).toBe(25);
  });
});
