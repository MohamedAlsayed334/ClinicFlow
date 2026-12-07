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
import mongoose, { Types } from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import bcrypt from "bcrypt";
import { DateTime } from "luxon";
import { app } from "../app.js";
import { env } from "../config/env.js";
import { ar } from "../content/ar.js";
import { loginRateLimiterStore } from "../middleware/rateLimitMiddleware.js";
import { Appointment } from "../models/Appointment.js";
import { Area } from "../models/Area.js";
import { Doctor } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import { User } from "../models/User.js";
import { seedDatabase } from "../seed.js";

let mongoServer: MongoMemoryServer;
let adminCookie: string;
let patientCookie: string;
let specialtyId: string;
let areaId: string;

interface AdminDoctorResponse {
  id: string;
  nameAr: string;
  titleAr: string;
  specialty: { id: string; nameAr: string };
  area: { id: string; nameAr: string };
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
  weeklySchedule: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  }>;
  isActive: boolean;
}

type AdminCall = (cookie?: string) => Promise<request.Response>;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await User.init();
  await Doctor.init();
  await Appointment.init();
});

afterAll(async () => {
  loginRateLimiterStore.shutdown();
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Appointment.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Area.deleteMany({});
  await User.deleteMany({});
  await loginRateLimiterStore.resetAll();

  const specialty = await Specialty.create({ nameAr: "أطفال" });
  const area = await Area.create({ nameAr: "مدينة نصر" });
  specialtyId = String(specialty._id);
  areaId = String(area._id);

  const passwordHash = await bcrypt.hash("AdminPass123", 10);
  await User.create({
    name: "المدير",
    email: "admin@example.com",
    passwordHash,
    role: "admin",
  });
  adminCookie = await loginAndGetCookie("admin@example.com", "AdminPass123");

  const patientRes = await request(app).post("/api/auth/register").send({
    name: "مريض عادي",
    email: "patient@example.com",
    password: "Password123",
  });
  expect(patientRes.status).toBe(201);
  patientCookie = extractTokenCookie(patientRes);
});

afterEach(() => {
  vi.useRealTimers();
});

function extractTokenCookie(res: request.Response): string {
  const setCookie = res.headers["set-cookie"];
  const cookies = Array.isArray(setCookie)
    ? setCookie
    : setCookie
      ? [setCookie]
      : [];
  const tokenCookie = cookies.find((c) => c.startsWith("token="));
  expect(tokenCookie).toBeDefined();
  return (tokenCookie ?? "").split(";")[0];
}

async function loginAndGetCookie(
  email: string,
  password: string,
): Promise<string> {
  const res = await request(app).post("/api/auth/login").send({
    email,
    password,
  });
  expect(res.status).toBe(200);
  return extractTokenCookie(res);
}

function tomorrowDayOfWeek(): number {
  return DateTime.now().setZone("Africa/Cairo").plus({ days: 1 }).weekday % 7;
}

function doctorPayload(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    specialty: specialtyId,
    area: areaId,
    yearsOfExperience: 8,
    rating: 4.9,
    reviewCount: 120,
    consultationFee: 300,
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    weeklySchedule: [
      { dayOfWeek: tomorrowDayOfWeek(), startTime: "10:00", endTime: "12:00" },
    ],
    ...overrides,
  };
}

async function createDoctor(
  overrides: Record<string, unknown> = {},
): Promise<AdminDoctorResponse> {
  const res = await request(app)
    .post("/api/admin/doctors")
    .set("Cookie", adminCookie)
    .send(doctorPayload(overrides));
  expect(res.status).toBe(201);
  return res.body.doctor as AdminDoctorResponse;
}

async function bookFirstAvailableSlot(
  doctorId: string,
): Promise<{ code: string; startsAt: string }> {
  const slotsRes = await request(app).get(`/api/doctors/${doctorId}/slots`);
  expect(slotsRes.status).toBe(200);
  const startsAt: string = slotsRes.body.days[0].slots[0].startsAt;
  const res = await request(app).post("/api/appointments").send({
    doctorId,
    startsAt,
    patientName: "أحمد علي",
    patientPhone: "01012345678",
  });
  expect(res.status).toBe(201);
  return res.body.appointment as { code: string; startsAt: string };
}

function withCookie(test: request.Test, cookie?: string): request.Test {
  return cookie ? test.set("Cookie", cookie) : test;
}

describe("Admin access control", () => {
  it("rejects unauthenticated and patient requests on every admin endpoint", async () => {
    const doctor = await createDoctor();

    const calls: Array<{ label: string; run: AdminCall }> = [
      {
        label: "GET /api/admin/doctors",
        run: (cookie) =>
          withCookie(request(app).get("/api/admin/doctors"), cookie),
      },
      {
        label: "POST /api/admin/doctors",
        run: (cookie) =>
          withCookie(
            request(app).post("/api/admin/doctors").send(doctorPayload()),
            cookie,
          ),
      },
      {
        label: "PUT /api/admin/doctors/:id",
        run: (cookie) =>
          withCookie(
            request(app)
              .put(`/api/admin/doctors/${doctor.id}`)
              .send({ titleAr: "استشاري أطفال" }),
            cookie,
          ),
      },
      {
        label: "PUT /api/admin/doctors/:id/schedule",
        run: (cookie) =>
          withCookie(
            request(app)
              .put(`/api/admin/doctors/${doctor.id}/schedule`)
              .send({ weeklySchedule: [] }),
            cookie,
          ),
      },
      {
        label: "DELETE /api/admin/doctors/:id",
        run: (cookie) =>
          withCookie(
            request(app).delete(`/api/admin/doctors/${doctor.id}`),
            cookie,
          ),
      },
      {
        label: "GET /api/admin/appointments",
        run: (cookie) =>
          withCookie(request(app).get("/api/admin/appointments"), cookie),
      },
      {
        label: "POST /api/admin/appointments/:code/cancel",
        run: (cookie) =>
          withCookie(
            request(app).post("/api/admin/appointments/ABCD2345/cancel"),
            cookie,
          ),
      },
    ];

    for (const call of calls) {
      const unauthenticated = await call.run();
      expect(unauthenticated.status, call.label).toBe(401);
      expect(unauthenticated.body.error.code, call.label).toBe(
        "UNAUTHENTICATED",
      );

      const patient = await call.run(patientCookie);
      expect(patient.status, call.label).toBe(403);
      expect(patient.body.error.code, call.label).toBe("FORBIDDEN");
    }
  });
});

describe("Admin doctor management", () => {
  it("creates a doctor with a schedule and exposes bookable slots publicly", async () => {
    const doctor = await createDoctor();

    expect(doctor).toMatchObject({
      nameAr: "د. مريم أحمد",
      titleAr: "طبيبة أطفال",
      specialty: { id: specialtyId, nameAr: "أطفال" },
      area: { id: areaId, nameAr: "مدينة نصر" },
      yearsOfExperience: 8,
      rating: 4.9,
      reviewCount: 120,
      consultationFee: 300,
      clinicName: "عيادة الشفاء",
      clinicAddress: "شارع مكرم عبيد",
      isActive: true,
    });
    expect(doctor.weeklySchedule).toEqual([
      { dayOfWeek: tomorrowDayOfWeek(), startTime: "10:00", endTime: "12:00" },
    ]);

    const publicList = await request(app).get("/api/doctors");
    expect(publicList.status).toBe(200);
    const publicIds = publicList.body.items.map(
      (item: { id: string }) => item.id,
    );
    expect(publicIds).toContain(doctor.id);

    const slots = await request(app).get(`/api/doctors/${doctor.id}/slots`);
    expect(slots.status).toBe(200);
    expect(slots.body.days.length).toBeGreaterThan(0);
    expect(slots.body.days[0].slots.length).toBeGreaterThan(0);
  });

  it("validates doctor creation fields and rejects unknown specialty or area", async () => {
    const invalid = await request(app)
      .post("/api/admin/doctors")
      .set("Cookie", adminCookie)
      .send({
        nameAr: "   ",
        titleAr: "",
        specialty: "not-an-id",
        area: "not-an-id",
        yearsOfExperience: -1,
        rating: 6,
        reviewCount: 1.5,
        consultationFee: -10,
        clinicName: "",
        clinicAddress: "",
        weeklySchedule: "not-an-array",
      });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    expect(invalid.body.error.fields).toMatchObject({
      nameAr: ar.invalidDoctorName,
      titleAr: ar.invalidDoctorTitle,
      specialty: ar.invalidSpecialtyId,
      area: ar.invalidAreaId,
      yearsOfExperience: ar.invalidYearsOfExperience,
      rating: ar.invalidRating,
      reviewCount: ar.invalidReviewCount,
      consultationFee: ar.invalidConsultationFee,
      clinicName: ar.invalidClinicName,
      clinicAddress: ar.invalidClinicAddress,
      weeklySchedule: ar.invalidWeeklySchedule,
    });

    const unknownReferences = await request(app)
      .post("/api/admin/doctors")
      .set("Cookie", adminCookie)
      .send(
        doctorPayload({
          specialty: String(new Types.ObjectId()),
          area: String(new Types.ObjectId()),
        }),
      );

    expect(unknownReferences.status).toBe(400);
    expect(unknownReferences.body.error.code).toBe("VALIDATION_ERROR");
    expect(unknownReferences.body.error.fields).toEqual({
      specialty: ar.invalidSpecialtyId,
      area: ar.invalidAreaId,
    });
  });

  it("edits doctor fields and rejects invalid, empty, or unknown updates", async () => {
    const doctor = await createDoctor();

    const updated = await request(app)
      .put(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie)
      .send({
        titleAr: "استشاري أطفال",
        yearsOfExperience: 10,
        rating: 4.8,
        consultationFee: 350,
      });

    expect(updated.status).toBe(200);
    expect(updated.body.doctor).toMatchObject({
      titleAr: "استشاري أطفال",
      yearsOfExperience: 10,
      rating: 4.8,
      consultationFee: 350,
    });

    const publicDetail = await request(app).get(`/api/doctors/${doctor.id}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.titleAr).toBe("استشاري أطفال");

    const invalid = await request(app)
      .put(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie)
      .send({ rating: 9 });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.fields).toEqual({ rating: ar.invalidRating });

    const empty = await request(app)
      .put(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie)
      .send({});

    expect(empty.status).toBe(400);
    expect(empty.body.error.fields).toEqual({ body: ar.noFieldsToUpdate });

    const unknown = await request(app)
      .put(`/api/admin/doctors/${String(new Types.ObjectId())}`)
      .set("Cookie", adminCookie)
      .send({ titleAr: "استشاري أطفال" });

    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");

    const malformed = await request(app)
      .put("/api/admin/doctors/not-an-id")
      .set("Cookie", adminCookie)
      .send({ titleAr: "استشاري أطفال" });

    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe("NOT_FOUND");
  });

  it("replaces the weekly schedule", async () => {
    const doctor = await createDoctor();
    const schedule = [
      { dayOfWeek: 0, startTime: "09:00", endTime: "11:30" },
      { dayOfWeek: 3, startTime: "14:00", endTime: "17:00" },
    ];

    const res = await request(app)
      .put(`/api/admin/doctors/${doctor.id}/schedule`)
      .set("Cookie", adminCookie)
      .send({ weeklySchedule: schedule });

    expect(res.status).toBe(200);
    expect(res.body.doctor.weeklySchedule).toEqual(schedule);

    const publicDetail = await request(app).get(`/api/doctors/${doctor.id}`);
    expect(publicDetail.body.weeklySchedule).toEqual(schedule);
  });

  it("rejects every invalid weekly schedule case", async () => {
    const doctor = await createDoctor();
    const cases: Array<{
      label: string;
      body: Record<string, unknown>;
      field: string;
      message: string;
    }> = [
      {
        label: "duplicate day",
        body: {
          weeklySchedule: [
            { dayOfWeek: 0, startTime: "10:00", endTime: "11:00" },
            { dayOfWeek: 0, startTime: "12:00", endTime: "13:00" },
          ],
        },
        field: "weeklySchedule",
        message: ar.duplicateScheduleDay,
      },
      {
        label: "day out of range",
        body: {
          weeklySchedule: [
            { dayOfWeek: 7, startTime: "10:00", endTime: "11:00" },
          ],
        },
        field: "dayOfWeek",
        message: ar.invalidDayOfWeek,
      },
      {
        label: "start not on a 30-minute boundary",
        body: {
          weeklySchedule: [
            { dayOfWeek: 0, startTime: "10:15", endTime: "11:00" },
          ],
        },
        field: "startTime",
        message: ar.invalidStartTime,
      },
      {
        label: "end not on a 30-minute boundary",
        body: {
          weeklySchedule: [
            { dayOfWeek: 0, startTime: "10:00", endTime: "11:15" },
          ],
        },
        field: "endTime",
        message: ar.invalidEndTime,
      },
      {
        label: "start not before end",
        body: {
          weeklySchedule: [
            { dayOfWeek: 0, startTime: "12:00", endTime: "11:00" },
          ],
        },
        field: "endTime",
        message: ar.invalidTimeRange,
      },
      {
        label: "malformed time",
        body: {
          weeklySchedule: [
            { dayOfWeek: 0, startTime: "9:00", endTime: "11:00" },
          ],
        },
        field: "startTime",
        message: ar.invalidStartTime,
      },
      {
        label: "not an array",
        body: { weeklySchedule: "10:00-11:00" },
        field: "weeklySchedule",
        message: ar.invalidWeeklySchedule,
      },
      {
        label: "missing schedule",
        body: {},
        field: "weeklySchedule",
        message: ar.invalidWeeklySchedule,
      },
    ];

    for (const testCase of cases) {
      const res = await request(app)
        .put(`/api/admin/doctors/${doctor.id}/schedule`)
        .set("Cookie", adminCookie)
        .send(testCase.body);

      expect(res.status, testCase.label).toBe(400);
      expect(res.body.error.code, testCase.label).toBe("VALIDATION_ERROR");
      expect(res.body.error.fields[testCase.field], testCase.label).toBe(
        testCase.message,
      );
    }

    const unknown = await request(app)
      .put(`/api/admin/doctors/${String(new Types.ObjectId())}/schedule`)
      .set("Cookie", adminCookie)
      .send({ weeklySchedule: [] });

    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");
  });

  it("soft deletes a doctor, hides it publicly, and keeps it in the admin list", async () => {
    const doctor = await createDoctor();

    const deleted = await request(app)
      .delete(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie);

    expect(deleted.status).toBe(200);
    expect(deleted.body.doctor.isActive).toBe(false);

    const publicList = await request(app).get("/api/doctors");
    const publicIds = publicList.body.items.map(
      (item: { id: string }) => item.id,
    );
    expect(publicIds).not.toContain(doctor.id);

    const publicDetail = await request(app).get(`/api/doctors/${doctor.id}`);
    expect(publicDetail.status).toBe(404);
    expect(publicDetail.body.error.code).toBe("NOT_FOUND");

    const adminList = await request(app)
      .get("/api/admin/doctors")
      .set("Cookie", adminCookie);
    expect(adminList.status).toBe(200);
    const adminDoctor = adminList.body.items.find(
      (item: { id: string }) => item.id === doctor.id,
    );
    expect(adminDoctor).toBeDefined();
    expect(adminDoctor.isActive).toBe(false);
  });

  it("blocks soft delete while a future confirmed appointment exists", async () => {
    const doctor = await createDoctor();
    const appointment = await bookFirstAvailableSlot(doctor.id);

    const blocked = await request(app)
      .delete(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie);

    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toEqual({
      code: "HAS_FUTURE_APPOINTMENTS",
      message: ar.hasFutureAppointments,
    });

    const stillPublic = await request(app).get(`/api/doctors/${doctor.id}`);
    expect(stillPublic.status).toBe(200);

    const cancelled = await request(app)
      .post(`/api/admin/appointments/${appointment.code}/cancel`)
      .set("Cookie", adminCookie);
    expect(cancelled.status).toBe(200);

    const deleted = await request(app)
      .delete(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie);
    expect(deleted.status).toBe(200);
    expect(deleted.body.doctor.isActive).toBe(false);
  });

  it("blocks deactivating a doctor through PUT while a future confirmed appointment exists", async () => {
    const doctor = await createDoctor();
    const appointment = await bookFirstAvailableSlot(doctor.id);

    const blocked = await request(app)
      .put(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie)
      .send({ isActive: false });

    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toEqual({
      code: "HAS_FUTURE_APPOINTMENTS",
      message: ar.hasFutureAppointments,
    });

    const stillPublic = await request(app).get(`/api/doctors/${doctor.id}`);
    expect(stillPublic.status).toBe(200);

    const cancelled = await request(app)
      .post(`/api/admin/appointments/${appointment.code}/cancel`)
      .set("Cookie", adminCookie);
    expect(cancelled.status).toBe(200);

    const deactivated = await request(app)
      .put(`/api/admin/doctors/${doctor.id}`)
      .set("Cookie", adminCookie)
      .send({ isActive: false });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.doctor.isActive).toBe(false);

    const publicDetail = await request(app).get(`/api/doctors/${doctor.id}`);
    expect(publicDetail.status).toBe(404);
    expect(publicDetail.body.error.code).toBe("NOT_FOUND");
  });
});

describe("Admin appointments", () => {
  it("lists appointments sorted by startsAt descending with doctor summary and filters", async () => {
    const doctorA = await createDoctor({ nameAr: "د. أحمد سامي" });
    const doctorB = await createDoctor({ nameAr: "د. سلمى عادل" });

    const today = DateTime.now().setZone("Africa/Cairo").startOf("day");
    const todaySlot = today.set({ hour: 10, minute: 0 }).toJSDate();
    const tomorrowSlot = today
      .plus({ days: 1 })
      .set({ hour: 10, minute: 0 })
      .toJSDate();
    const dayAfterSlot = today
      .plus({ days: 2 })
      .set({ hour: 10, minute: 0 })
      .toJSDate();

    await Appointment.insertMany([
      {
        code: "ADMF0001",
        doctor: doctorA.id,
        patientName: "أحمد علي",
        patientPhone: "01012345678",
        startsAt: todaySlot,
        endsAt: new Date(todaySlot.getTime() + 30 * 60 * 1000),
        status: "confirmed",
      },
      {
        code: "ADMF0002",
        doctor: doctorB.id,
        patientName: "سارة حسن",
        patientPhone: "01112345678",
        startsAt: tomorrowSlot,
        endsAt: new Date(tomorrowSlot.getTime() + 30 * 60 * 1000),
        status: "cancelled",
        cancelledAt: new Date(),
        cancelledBy: "patient",
      },
      {
        code: "ADMF0003",
        doctor: doctorA.id,
        patientName: "خالد إبراهيم",
        patientPhone: "01212345678",
        startsAt: dayAfterSlot,
        endsAt: new Date(dayAfterSlot.getTime() + 30 * 60 * 1000),
        status: "confirmed",
      },
    ]);

    const all = await request(app)
      .get("/api/admin/appointments")
      .set("Cookie", adminCookie);

    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.page).toBe(1);
    expect(all.body.pageSize).toBe(10);
    expect(all.body.items.map((item: { code: string }) => item.code)).toEqual([
      "ADMF0003",
      "ADMF0002",
      "ADMF0001",
    ]);
    expect(all.body.items[0].doctor).toEqual({
      id: doctorA.id,
      nameAr: "د. أحمد سامي",
      titleAr: "طبيبة أطفال",
      clinicName: "عيادة الشفاء",
      clinicAddress: "شارع مكرم عبيد",
      consultationFee: 300,
    });
    expect(all.body.items[1].cancelledBy).toBe("patient");
    expect(all.body.items[1].canCancel).toBe(false);
    expect(all.body.items[0].canCancel).toBe(true);

    const byStatus = await request(app)
      .get("/api/admin/appointments?status=cancelled")
      .set("Cookie", adminCookie);
    expect(
      byStatus.body.items.map((item: { code: string }) => item.code),
    ).toEqual(["ADMF0002"]);

    const byDoctor = await request(app)
      .get(`/api/admin/appointments?doctorId=${doctorB.id}`)
      .set("Cookie", adminCookie);
    expect(
      byDoctor.body.items.map((item: { code: string }) => item.code),
    ).toEqual(["ADMF0002"]);

    const dateLabel = today.toISODate() ?? "";
    const byDate = await request(app)
      .get(`/api/admin/appointments?date=${dateLabel}`)
      .set("Cookie", adminCookie);
    expect(
      byDate.body.items.map((item: { code: string }) => item.code),
    ).toEqual(["ADMF0001"]);

    const paged = await request(app)
      .get("/api/admin/appointments?page=2&pageSize=1")
      .set("Cookie", adminCookie);
    expect(paged.body.items).toHaveLength(1);
    expect(paged.body.items[0].code).toBe("ADMF0002");

    const invalid = await request(app)
      .get(
        "/api/admin/appointments?status=bad&doctorId=bad&date=2026-13-40&page=0&pageSize=50",
      )
      .set("Cookie", adminCookie);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    expect(invalid.body.error.fields).toMatchObject({
      status: ar.invalidAppointmentStatus,
      doctorId: ar.invalidDoctorId,
      date: ar.invalidDate,
      page: ar.invalidPage,
      pageSize: ar.invalidPageSize,
    });
  });

  it("marks confirmed appointments with a past startsAt as not cancellable", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const nowCairo = DateTime.now()
      .setZone("Africa/Cairo")
      .set({ second: 0, millisecond: 0 });
    vi.setSystemTime(nowCairo.toJSDate());

    const doctor = await createDoctor();
    const pastStart = nowCairo.minus({ hours: 1 }).toJSDate();
    const futureStart = nowCairo.plus({ hours: 1 }).toJSDate();

    await Appointment.insertMany([
      {
        code: "PASTADM1",
        doctor: doctor.id,
        patientName: "مريض سابق",
        patientPhone: "01012345678",
        startsAt: pastStart,
        endsAt: new Date(pastStart.getTime() + 30 * 60 * 1000),
        status: "confirmed",
      },
      {
        code: "FUTRADM1",
        doctor: doctor.id,
        patientName: "مريض قادم",
        patientPhone: "01112345678",
        startsAt: futureStart,
        endsAt: new Date(futureStart.getTime() + 30 * 60 * 1000),
        status: "confirmed",
      },
    ]);

    const res = await request(app)
      .get("/api/admin/appointments")
      .set("Cookie", adminCookie);

    expect(res.status).toBe(200);
    const items = res.body.items as Array<{ code: string; canCancel: boolean }>;
    expect(items.find((item) => item.code === "PASTADM1")?.canCancel).toBe(
      false,
    );
    expect(items.find((item) => item.code === "FUTRADM1")?.canCancel).toBe(
      true,
    );
  });

  it("cancels inside the 3-hour window, marks cancelledBy admin, and frees the slot", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const nowCairo = DateTime.fromISO("2026-12-01T12:00:00", {
      zone: "Africa/Cairo",
    });
    vi.setSystemTime(nowCairo.toJSDate());

    const doctor = await createDoctor({
      weeklySchedule: [
        {
          dayOfWeek: nowCairo.weekday % 7,
          startTime: "10:00",
          endTime: "16:00",
        },
      ],
    });

    const startsAt =
      nowCairo
        .set({ hour: 12, minute: 30, second: 0, millisecond: 0 })
        .toUTC()
        .toISO() ?? "";

    const booked = await request(app).post("/api/appointments").send({
      doctorId: doctor.id,
      startsAt,
      patientName: "أحمد علي",
      patientPhone: "01012345678",
    });
    expect(booked.status).toBe(201);
    const code = booked.body.appointment.code as string;

    const guestCancel = await request(app)
      .post("/api/appointments/cancel")
      .send({
        code,
        phone: "01012345678",
      });
    expect(guestCancel.status).toBe(422);
    expect(guestCancel.body.error.code).toBe("CANCEL_WINDOW_PASSED");

    const adminCancel = await request(app)
      .post(`/api/admin/appointments/${code}/cancel`)
      .set("Cookie", adminCookie);

    expect(adminCancel.status).toBe(200);
    expect(adminCancel.body.appointment.status).toBe("cancelled");
    expect(adminCancel.body.appointment.cancelledBy).toBe("admin");
    expect(adminCancel.body.appointment.canCancel).toBe(false);

    const dbAppointment = await Appointment.findOne({ code }).lean();
    expect(dbAppointment?.cancelledBy).toBe("admin");
    expect(dbAppointment?.cancelledAt).toBeDefined();

    const slots = await request(app).get(`/api/doctors/${doctor.id}/slots`);
    const availableSlots = slots.body.days.flatMap(
      (day: { slots: Array<{ startsAt: string }> }) =>
        day.slots.map((slot) => slot.startsAt),
    );
    expect(availableSlots).toContain(startsAt);

    const cancelAgain = await request(app)
      .post(`/api/admin/appointments/${code}/cancel`)
      .set("Cookie", adminCookie);
    expect(cancelAgain.status).toBe(409);
    expect(cancelAgain.body.error).toEqual({
      code: "ALREADY_CANCELLED",
      message: ar.alreadyCancelled,
    });

    const unknown = await request(app)
      .post("/api/admin/appointments/ZZZZ9999/cancel")
      .set("Cookie", adminCookie);
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");
  });
});

describe("Seed admin", () => {
  it("logs in with ADMIN_EMAIL and ADMIN_PASSWORD after seeding", async () => {
    const originalEmail = env.ADMIN_EMAIL;
    const originalPassword = env.ADMIN_PASSWORD;
    env.ADMIN_EMAIL = "seed-admin@example.com";
    env.ADMIN_PASSWORD = "SeedAdmin123";

    try {
      await seedDatabase();

      const res = await request(app).post("/api/auth/login").send({
        email: env.ADMIN_EMAIL,
        password: env.ADMIN_PASSWORD,
      });

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        email: "seed-admin@example.com",
        role: "admin",
      });
      expect(res.body.user.passwordHash).toBeUndefined();

      const cookie = extractTokenCookie(res);
      const adminList = await request(app)
        .get("/api/admin/doctors")
        .set("Cookie", cookie);
      expect(adminList.status).toBe(200);
      expect(adminList.body.total).toBe(24);

      const confirmed = await Appointment.find({
        status: "confirmed",
      }).lean();
      expect(confirmed).toHaveLength(3);
      expect(confirmed.map((appointment) => appointment.code).sort()).toEqual([
        "SEEDAAAA",
        "SEEDBBBB",
        "SEEDCCCC",
      ]);
      for (const appointment of confirmed) {
        expect(appointment.startsAt.getTime()).toBeGreaterThan(Date.now());
      }
    } finally {
      env.ADMIN_EMAIL = originalEmail;
      env.ADMIN_PASSWORD = originalPassword;
    }
  });

  it("creates exactly three sample appointments regardless of the weekday", async () => {
    const originalEmail = env.ADMIN_EMAIL;
    const originalPassword = env.ADMIN_PASSWORD;
    env.ADMIN_EMAIL = "seed-admin@example.com";
    env.ADMIN_PASSWORD = "SeedAdmin123";

    try {
      const friday = DateTime.fromISO("2026-12-04T12:00:00", {
        zone: "Africa/Cairo",
      }).toJSDate();

      await seedDatabase(friday);

      const confirmed = await Appointment.find({
        status: "confirmed",
      }).lean();
      expect(confirmed).toHaveLength(3);
      expect(confirmed.map((appointment) => appointment.code).sort()).toEqual([
        "SEEDAAAA",
        "SEEDBBBB",
        "SEEDCCCC",
      ]);
      for (const appointment of confirmed) {
        expect(appointment.startsAt.getTime()).toBeGreaterThan(
          friday.getTime(),
        );
      }
    } finally {
      env.ADMIN_EMAIL = originalEmail;
      env.ADMIN_PASSWORD = originalPassword;
    }
  });
});
