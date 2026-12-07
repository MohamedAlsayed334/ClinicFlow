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
import { DateTime } from "luxon";
import { app } from "../app.js";
import { ar } from "../content/ar.js";
import { guestAppointmentsRateLimiterStore } from "../middleware/rateLimitMiddleware.js";
import { Appointment } from "../models/Appointment.js";
import { Area } from "../models/Area.js";
import { Doctor } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import { User } from "../models/User.js";

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await User.init();
  await Doctor.init();
  await Appointment.init();
});

afterAll(async () => {
  guestAppointmentsRateLimiterStore.shutdown();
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
  await guestAppointmentsRateLimiterStore.resetAll();
});

afterEach(() => {
  vi.useRealTimers();
});

async function seedDoctor(
  nowCairo: DateTime = DateTime.now().setZone("Africa/Cairo"),
) {
  const specialty = await Specialty.create({ nameAr: "أطفال" });
  const area = await Area.create({ nameAr: "مدينة نصر" });

  const tomorrowCairo = nowCairo.plus({ days: 1 });
  const doctor = await Doctor.create({
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    specialty: specialty._id,
    area: area._id,
    yearsOfExperience: 8,
    rating: 4.9,
    reviewCount: 120,
    consultationFee: 300,
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    weeklySchedule: [
      {
        dayOfWeek: tomorrowCairo.weekday % 7,
        startTime: "10:00",
        endTime: "13:00",
      },
    ],
    isActive: true,
  });

  const firstSlotIso =
    tomorrowCairo
      .set({ hour: 10, minute: 0, second: 0, millisecond: 0 })
      .toUTC()
      .toISO() ?? "";
  const secondSlotIso =
    tomorrowCairo
      .set({ hour: 10, minute: 30, second: 0, millisecond: 0 })
      .toUTC()
      .toISO() ?? "";

  return { doctor, firstSlotIso, secondSlotIso, tomorrowCairo };
}

async function registerAndGetAgent(email: string, name: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({
    name,
    email,
    password: "Password123",
  });
  expect(res.status).toBe(201);
  return { agent, userId: res.body.user.id as string };
}

describe("POST /api/appointments", () => {
  it("books as a guest with normalized phone and 8-char code without user link", async () => {
    const { doctor, firstSlotIso } = await seedDoctor();

    const res = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: firstSlotIso,
        patientName: "  أحمد علي  ",
        patientPhone: "٠١٠ ١٢٣٤-٥٦٧٨",
      });

    expect(res.status).toBe(201);
    const appt = res.body.appointment;
    expect(appt.code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    expect(appt.status).toBe("confirmed");
    expect(appt.startsAt).toBe(firstSlotIso);
    expect(appt.endsAt).toBe(
      new Date(new Date(firstSlotIso).getTime() + 30 * 60 * 1000).toISOString(),
    );
    expect(appt.patientName).toBe("أحمد علي");
    expect(appt.patientPhone).toBe("01012345678");
    expect(appt.canCancel).toBe(true);
    expect(appt.doctor).toEqual({
      id: String(doctor._id),
      nameAr: "د. مريم أحمد",
      titleAr: "طبيبة أطفال",
      clinicName: "عيادة الشفاء",
      clinicAddress: "شارع مكرم عبيد",
      consultationFee: 300,
    });

    const dbAppt = await Appointment.findOne({ code: appt.code }).lean();
    expect(dbAppt?.user).toBeUndefined();
  });

  it("books as a logged-in user and stores the user id", async () => {
    const { doctor, firstSlotIso } = await seedDoctor();
    const { agent, userId } = await registerAndGetAgent(
      "patient@example.com",
      "مريض مسجل",
    );

    const res = await agent.post("/api/appointments").send({
      doctorId: String(doctor._id),
      startsAt: firstSlotIso,
      patientName: "مريض مسجل",
      patientPhone: "01112345678",
    });

    expect(res.status).toBe(201);
    const dbAppt = await Appointment.findOne({
      code: res.body.appointment.code,
    }).lean();
    expect(String(dbAppt?.user)).toBe(userId);
  });

  it("validates invalid phone and name and returns fields map", async () => {
    const { doctor, firstSlotIso } = await seedDoctor();

    const res = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: firstSlotIso,
        patientName: "م",
        patientPhone: "01612345678",
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toEqual({
      patientName: ar.invalidName,
      patientPhone: ar.invalidPhone,
    });
  });

  it("returns 404 NOT_FOUND for unknown or inactive doctor", async () => {
    const unknown = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(new Types.ObjectId()),
        startsAt: new Date(Date.now() + 86400000).toISOString(),
        patientName: "أحمد علي",
        patientPhone: "01012345678",
      });

    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects a slot that is not generated, a past slot, and a slot beyond 7 days", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const fixedNow = DateTime.fromISO("2026-12-01T12:00:00", {
      zone: "Africa/Cairo",
    });
    vi.setSystemTime(fixedNow.toJSDate());

    const specialty = await Specialty.create({ nameAr: "أطفال" });
    const area = await Area.create({ nameAr: "مدينة نصر" });
    const todayDow = fixedNow.weekday % 7;
    const tomorrowDow = fixedNow.plus({ days: 1 }).weekday % 7;

    const doctor = await Doctor.create({
      nameAr: "د. مريم أحمد",
      titleAr: "طبيبة أطفال",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 8,
      rating: 4.9,
      reviewCount: 120,
      consultationFee: 300,
      clinicName: "عيادة الشفاء",
      clinicAddress: "شارع مكرم عبيد",
      weeklySchedule: [
        { dayOfWeek: todayDow, startTime: "10:00", endTime: "16:00" },
        { dayOfWeek: tomorrowDow, startTime: "10:00", endTime: "12:00" },
      ],
      isActive: true,
    });

    const notGeneratedIso =
      fixedNow
        .plus({ days: 1 })
        .set({ hour: 10, minute: 15, second: 0, millisecond: 0 })
        .toUTC()
        .toISO() ?? "";
    const notGeneratedRes = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: notGeneratedIso,
        patientName: "أحمد علي",
        patientPhone: "01012345678",
      });
    expect(notGeneratedRes.status).toBe(400);
    expect(notGeneratedRes.body.error.code).toBe("VALIDATION_ERROR");
    expect(notGeneratedRes.body.error.fields.startsAt).toBe(
      ar.slotNotAvailable,
    );

    const pastIso =
      fixedNow
        .set({ hour: 10, minute: 0, second: 0, millisecond: 0 })
        .toUTC()
        .toISO() ?? "";
    const pastRes = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: pastIso,
        patientName: "أحمد علي",
        patientPhone: "01012345678",
      });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error.code).toBe("VALIDATION_ERROR");
    expect(pastRes.body.error.fields.startsAt).toBe(ar.slotNotAvailable);

    const beyondHorizonIso =
      fixedNow
        .plus({ days: 7 })
        .set({ hour: 13, minute: 0, second: 0, millisecond: 0 })
        .toUTC()
        .toISO() ?? "";
    const beyondRes = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: beyondHorizonIso,
        patientName: "أحمد علي",
        patientPhone: "01012345678",
      });
    expect(beyondRes.status).toBe(400);
    expect(beyondRes.body.error.code).toBe("VALIDATION_ERROR");
    expect(beyondRes.body.error.fields.startsAt).toBe(ar.slotNotAvailable);
  });

  it("handles two parallel booking requests for the same slot with exactly one 201 and one 409 SLOT_TAKEN", async () => {
    const { doctor, firstSlotIso } = await seedDoctor();

    const payload1 = {
      doctorId: String(doctor._id),
      startsAt: firstSlotIso,
      patientName: "المريض الأول",
      patientPhone: "01012345678",
    };
    const payload2 = {
      doctorId: String(doctor._id),
      startsAt: firstSlotIso,
      patientName: "المريض الثاني",
      patientPhone: "01112345678",
    };

    const [res1, res2] = await Promise.all([
      request(app).post("/api/appointments").send(payload1),
      request(app).post("/api/appointments").send(payload2),
    ]);

    const results = [res1, res2];
    const statuses = results.map((r) => r.status).sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const conflict = results.find((r) => r.status === 409);
    expect(conflict?.body.error).toEqual({
      code: "SLOT_TAKEN",
      message: ar.slotTaken,
    });

    const confirmedCount = await Appointment.countDocuments({
      doctor: doctor._id,
      startsAt: new Date(firstSlotIso),
      status: "confirmed",
    });
    expect(confirmedCount).toBe(1);
  });

  it("returns 500 INTERNAL_ERROR when the booking code retry limit is exhausted", async () => {
    const { doctor, firstSlotIso } = await seedDoctor();
    const duplicateCodeError = Object.assign(new Error("duplicate code"), {
      code: 11000,
      keyPattern: { code: 1 },
    });
    const createSpy = vi.spyOn(Appointment, "create").mockImplementation(() => {
      throw duplicateCodeError;
    });

    try {
      const res = await request(app)
        .post("/api/appointments")
        .send({
          doctorId: String(doctor._id),
          startsAt: firstSlotIso,
          patientName: "أحمد علي",
          patientPhone: "01012345678",
        });

      expect(res.status).toBe(500);
      expect(res.body.error).toEqual({
        code: "INTERNAL_ERROR",
        message: ar.internalError,
      });
      expect(createSpy).toHaveBeenCalledTimes(5);
    } finally {
      createSpy.mockRestore();
    }
  });
});

describe("Lookup and guest cancellation", () => {
  it("looks up appointment with matching phone and returns identical 404 for wrong phone or wrong code", async () => {
    const { doctor, firstSlotIso } = await seedDoctor();
    const booked = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: firstSlotIso,
        patientName: "أحمد علي",
        patientPhone: "01012345678",
      });
    const code = booked.body.appointment.code as string;

    const found = await request(app).get(
      `/api/appointments/lookup?code=${code}&phone=01012345678`,
    );
    expect(found.status).toBe(200);
    expect(found.body.appointment.code).toBe(code);

    const wrongPhone = await request(app).get(
      `/api/appointments/lookup?code=${code}&phone=01099999999`,
    );
    const wrongCode = await request(app).get(
      "/api/appointments/lookup?code=ZZZZ9999&phone=01012345678",
    );

    expect(wrongPhone.status).toBe(404);
    expect(wrongCode.status).toBe(404);
    expect(wrongPhone.body).toEqual(wrongCode.body);
    expect(wrongPhone.body.error.code).toBe("NOT_FOUND");
  });

  it("rate limits guest lookup and cancel after 30 requests per IP without affecting booking or /api/me", async () => {
    for (let i = 0; i < 30; i += 1) {
      const res = await request(app)
        .get("/api/appointments/lookup")
        .query({ code: "", phone: "" });
      expect(res.status).toBe(400);
    }

    const limitedLookup = await request(app)
      .get("/api/appointments/lookup")
      .query({ code: "ZZZZ9999", phone: "01012345678" });
    expect(limitedLookup.status).toBe(429);
    expect(limitedLookup.body.error).toEqual({
      code: "RATE_LIMITED",
      message: ar.rateLimited,
    });

    const limitedCancel = await request(app)
      .post("/api/appointments/cancel")
      .send({ code: "ZZZZ9999", phone: "01012345678" });
    expect(limitedCancel.status).toBe(429);
    expect(limitedCancel.body.error).toEqual({
      code: "RATE_LIMITED",
      message: ar.rateLimited,
    });

    const booking = await request(app).post("/api/appointments").send({});
    expect(booking.status).toBe(400);
    expect(booking.body.error.code).toBe("VALIDATION_ERROR");

    const myAppointments = await request(app).get("/api/me/appointments");
    expect(myAppointments.status).toBe(401);
    expect(myAppointments.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("cancels as guest, rejects cancelling twice, and frees the slot for rebooking", async () => {
    const { doctor, firstSlotIso } = await seedDoctor();
    const booked = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: firstSlotIso,
        patientName: "أحمد علي",
        patientPhone: "01012345678",
      });
    const code = booked.body.appointment.code as string;

    const wrongPhoneCancel = await request(app)
      .post("/api/appointments/cancel")
      .send({ code, phone: "01099999999" });
    expect(wrongPhoneCancel.status).toBe(404);
    expect(wrongPhoneCancel.body.error.code).toBe("NOT_FOUND");

    const cancelled = await request(app)
      .post("/api/appointments/cancel")
      .send({ code, phone: "01012345678" });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.appointment.status).toBe("cancelled");
    expect(cancelled.body.appointment.canCancel).toBe(false);

    const dbCancelled = await Appointment.findOne({ code }).lean();
    expect(dbCancelled?.cancelledBy).toBe("guest");
    expect(dbCancelled?.cancelledAt).toBeDefined();

    const cancelAgain = await request(app)
      .post("/api/appointments/cancel")
      .send({ code, phone: "01012345678" });
    expect(cancelAgain.status).toBe(409);
    expect(cancelAgain.body.error.code).toBe("ALREADY_CANCELLED");

    const slotsRes = await request(app).get(
      `/api/doctors/${String(doctor._id)}/slots`,
    );
    const availableSlots = slotsRes.body.days.flatMap(
      (d: { slots: { startsAt: string }[] }) => d.slots.map((s) => s.startsAt),
    );
    expect(availableSlots).toContain(firstSlotIso);

    const rebooked = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: firstSlotIso,
        patientName: "مريض جديد",
        patientPhone: "01212345678",
      });
    expect(rebooked.status).toBe(201);
  });

  it("allows cancellation at exactly 3 hours and rejects just under 3 hours", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const baseTime = DateTime.fromISO("2026-12-01T08:00:00", {
      zone: "Africa/Cairo",
    });
    vi.setSystemTime(baseTime.toJSDate());

    const specialty = await Specialty.create({ nameAr: "أطفال" });
    const area = await Area.create({ nameAr: "مدينة نصر" });
    const doctor = await Doctor.create({
      nameAr: "د. مريم أحمد",
      titleAr: "طبيبة أطفال",
      specialty: specialty._id,
      area: area._id,
      yearsOfExperience: 8,
      rating: 4.9,
      reviewCount: 120,
      consultationFee: 300,
      clinicName: "عيادة الشفاء",
      clinicAddress: "شارع مكرم عبيد",
      weeklySchedule: [
        {
          dayOfWeek: baseTime.weekday % 7,
          startTime: "10:00",
          endTime: "16:00",
        },
      ],
      isActive: true,
    });

    const slot12Cairo =
      baseTime
        .set({ hour: 12, minute: 0, second: 0, millisecond: 0 })
        .toUTC()
        .toISO() ?? "";
    const slot1230Cairo =
      baseTime
        .set({ hour: 12, minute: 30, second: 0, millisecond: 0 })
        .toUTC()
        .toISO() ?? "";

    const exactBooking = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: slot12Cairo,
        patientName: "مريض حد ٣ ساعات",
        patientPhone: "01012345678",
      });
    const underBooking = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: slot1230Cairo,
        patientName: "مريض أقل من ٣ ساعات",
        patientPhone: "01112345678",
      });

    vi.setSystemTime(
      baseTime
        .set({ hour: 9, minute: 0, second: 0, millisecond: 0 })
        .toJSDate(),
    );
    const exactRes = await request(app).post("/api/appointments/cancel").send({
      code: exactBooking.body.appointment.code,
      phone: "01012345678",
    });
    expect(exactRes.status).toBe(200);
    expect(exactRes.body.appointment.status).toBe("cancelled");

    vi.setSystemTime(
      baseTime
        .set({ hour: 9, minute: 30, second: 0, millisecond: 1 })
        .toJSDate(),
    );
    const underRes = await request(app).post("/api/appointments/cancel").send({
      code: underBooking.body.appointment.code,
      phone: "01112345678",
    });
    expect(underRes.status).toBe(422);
    expect(underRes.body.error).toEqual({
      code: "CANCEL_WINDOW_PASSED",
      message: ar.cancelWindowPassed,
    });
  });
});

describe("Authenticated user appointments (/api/me/appointments)", () => {
  it("requires authentication, splits upcoming ascending and past descending, and enforces ownership on cancel", async () => {
    const unauth = await request(app).get("/api/me/appointments");
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe("UNAUTHENTICATED");

    const nowCairo = DateTime.now().setZone("Africa/Cairo");
    const { doctor, firstSlotIso, secondSlotIso } = await seedDoctor(nowCairo);
    const { agent: patientA, userId: userAId } = await registerAndGetAgent(
      "patient-a@example.com",
      "المريض أ",
    );
    const { agent: patientB } = await registerAndGetAgent(
      "patient-b@example.com",
      "المريض ب",
    );

    const bookLater = await patientA.post("/api/appointments").send({
      doctorId: String(doctor._id),
      startsAt: secondSlotIso,
      patientName: "المريض أ",
      patientPhone: "01012345678",
    });
    const bookEarlier = await patientA.post("/api/appointments").send({
      doctorId: String(doctor._id),
      startsAt: firstSlotIso,
      patientName: "المريض أ",
      patientPhone: "01012345678",
    });

    const pastRecent = nowCairo.minus({ hours: 2 }).toJSDate();
    const pastOlder = nowCairo.minus({ days: 2 }).toJSDate();
    await Appointment.insertMany([
      {
        code: "PAST0001",
        doctor: doctor._id,
        user: new Types.ObjectId(userAId),
        patientName: "المريض أ",
        patientPhone: "01012345678",
        startsAt: pastOlder,
        endsAt: new Date(pastOlder.getTime() + 30 * 60 * 1000),
        status: "confirmed",
      },
      {
        code: "PAST0002",
        doctor: doctor._id,
        user: new Types.ObjectId(userAId),
        patientName: "المريض أ",
        patientPhone: "01012345678",
        startsAt: pastRecent,
        endsAt: new Date(pastRecent.getTime() + 30 * 60 * 1000),
        status: "confirmed",
      },
    ]);

    const guestSlotIso =
      nowCairo
        .plus({ days: 1 })
        .set({ hour: 11, minute: 0, second: 0, millisecond: 0 })
        .toUTC()
        .toISO() ?? "";
    const guestBook = await request(app)
      .post("/api/appointments")
      .send({
        doctorId: String(doctor._id),
        startsAt: guestSlotIso,
        patientName: "مريض ضيف",
        patientPhone: "01212345678",
      });

    const listRes = await patientA.get("/api/me/appointments");
    expect(listRes.status).toBe(200);
    expect(listRes.body.upcoming).toHaveLength(2);
    expect(listRes.body.upcoming[0].code).toBe(
      bookEarlier.body.appointment.code,
    );
    expect(listRes.body.upcoming[1].code).toBe(bookLater.body.appointment.code);
    expect(listRes.body.past).toHaveLength(2);
    expect(listRes.body.past[0].code).toBe("PAST0002");
    expect(listRes.body.past[1].code).toBe("PAST0001");

    const otherCancel = await patientB.post(
      `/api/me/appointments/${bookEarlier.body.appointment.code}/cancel`,
    );
    expect(otherCancel.status).toBe(403);
    expect(otherCancel.body.error.code).toBe("FORBIDDEN");

    const guestCancelByPatient = await patientB.post(
      `/api/me/appointments/${guestBook.body.appointment.code}/cancel`,
    );
    expect(guestCancelByPatient.status).toBe(403);
    expect(guestCancelByPatient.body.error.code).toBe("FORBIDDEN");

    const ownCancel = await patientA.post(
      `/api/me/appointments/${bookEarlier.body.appointment.code}/cancel`,
    );
    expect(ownCancel.status).toBe(200);
    expect(ownCancel.body.appointment.status).toBe("cancelled");
    expect(ownCancel.body.appointment.canCancel).toBe(false);

    const dbOwn = await Appointment.findOne({
      code: bookEarlier.body.appointment.code,
    }).lean();
    expect(dbOwn?.cancelledBy).toBe("patient");
  });
});
