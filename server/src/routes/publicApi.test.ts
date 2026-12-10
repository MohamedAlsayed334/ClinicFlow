import {
  afterAll,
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
import { Specialty } from "../models/Specialty.js";
import { clinic } from "../content/clinic.js";
import { Doctor } from "../models/Doctor.js";
import { Appointment } from "../models/Appointment.js";

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Appointment.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
});

function getTomorrowSchedule(): {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}[] {
  const tomorrow = DateTime.now().setZone("Africa/Cairo").plus({ days: 1 });
  return [
    {
      dayOfWeek: tomorrow.weekday % 7,
      startTime: "10:00",
      endTime: "12:00",
    },
  ];
}

function getDayAfterTomorrowSchedule(): {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}[] {
  const dayAfter = DateTime.now().setZone("Africa/Cairo").plus({ days: 2 });
  return [
    {
      dayOfWeek: dayAfter.weekday % 7,
      startTime: "14:00",
      endTime: "16:00",
    },
  ];
}

async function seedFixture() {
  const [pediatrics, dental] = await Specialty.insertMany([
    { nameAr: "أطفال" },
    { nameAr: "أسنان" },
  ]);

  const tomorrowSchedule = getTomorrowSchedule();
  const dayAfterSchedule = getDayAfterTomorrowSchedule();

  const [
    docEarliest,
    docHigherRating,
    docCheapest,
    docNoSchedule,
    docInactive,
  ] = await Doctor.insertMany([
    {
      nameAr: "د. مريم أحمد",
      titleAr: "طبيبة أطفال",
      specialty: pediatrics._id,
      yearsOfExperience: 8,
      consultationFee: 300,
      weeklySchedule: tomorrowSchedule,
      isActive: true,
    },
    {
      nameAr: "د. ياسر علي",
      titleAr: "استشاري أطفال",
      specialty: pediatrics._id,
      yearsOfExperience: 12,
      consultationFee: 400,
      weeklySchedule: dayAfterSchedule,
      isActive: true,
    },
    {
      nameAr: "د. أحمد سامي",
      titleAr: "أخصائي أسنان",
      specialty: dental._id,
      yearsOfExperience: 6,
      consultationFee: 200,
      weeklySchedule: dayAfterSchedule,
      isActive: true,
    },
    {
      nameAr: "د. سلمى عادل",
      titleAr: "طبيبة أطفال",
      specialty: pediatrics._id,
      yearsOfExperience: 5,
      consultationFee: 250,
      weeklySchedule: [],
      isActive: true,
    },
    {
      nameAr: "د. غير نشط",
      titleAr: "أخصائي أطفال",
      specialty: pediatrics._id,
      yearsOfExperience: 10,
      consultationFee: 100,
      weeklySchedule: tomorrowSchedule,
      isActive: false,
    },
  ]);

  return {
    pediatrics,
    dental,
    docEarliest,
    docHigherRating,
    docCheapest,
    docNoSchedule,
    docInactive,
  };
}

describe("GET /api/metadata", () => {
  it("returns the seeded specialties", async () => {
    await seedFixture();
    const res = await request(app).get("/api/metadata");

    expect(res.status).toBe(200);
    expect(res.body.specialties).toHaveLength(2);
    expect(res.body.specialties[0]).toEqual({
      id: expect.any(String),
      nameAr: "أطفال",
    });
  });

  it("returns 500 error format if database query fails", async () => {
    vi.spyOn(Specialty, "find").mockImplementationOnce(() => {
      throw new Error("db failure");
    });

    const res = await request(app).get("/api/metadata");

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe("INTERNAL_ERROR");
  });
});

describe("GET /api/doctors", () => {
  it("returns only active doctors with expected shape and excludes inactive", async () => {
    await seedFixture();
    const res = await request(app).get("/api/doctors");

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(4);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(10);
    expect(res.body.items).toHaveLength(4);

    const names = res.body.items.map((d: { nameAr: string }) => d.nameAr);
    expect(names).not.toContain("د. غير نشط");

    const first = res.body.items[0];
    expect(first).toEqual({
      id: expect.any(String),
      nameAr: "د. مريم أحمد",
      titleAr: "طبيبة أطفال",
      specialty: { id: expect.any(String), nameAr: "أطفال" },
      yearsOfExperience: 8,
      consultationFee: 300,
      bioAr: "",
      servicesAr: [],
      languagesAr: [],
      clinicName: clinic.nameAr,
      clinicAddress: clinic.addressAr,
      workingHoursLabel: "10:00 - 12:00",
      nextAvailableSlot: expect.any(String),
      imageUrl: null,
    });
  });

  it("places doctors with no schedule last under sort=earliest with nextAvailableSlot null", async () => {
    await seedFixture();
    const res = await request(app).get("/api/doctors?sort=earliest");

    expect(res.status).toBe(200);
    const items = res.body.items;
    expect(items[0].nameAr).toBe("د. مريم أحمد");
    expect(items[items.length - 1].nameAr).toBe("د. سلمى عادل");
    expect(items[items.length - 1].nextAvailableSlot).toBeNull();
  });

  it("filters by specialtyId and maxFee", async () => {
    const { pediatrics } = await seedFixture();

    const bySpecialty = await request(app).get(
      `/api/doctors?specialtyId=${String(pediatrics._id)}`,
    );
    expect(bySpecialty.status).toBe(200);
    expect(bySpecialty.body.total).toBe(3);

    const byFee = await request(app).get("/api/doctors?maxFee=250");
    expect(byFee.status).toBe(200);
    expect(byFee.body.total).toBe(2);
  });

  it("sorts by fee", async () => {
    await seedFixture();

    const byFee = await request(app).get("/api/doctors?sort=fee");
    expect(byFee.status).toBe(200);
    expect(byFee.body.items[0].nameAr).toBe("د. أحمد سامي");
  });

  it("paginates results with page and pageSize", async () => {
    await seedFixture();

    const res = await request(app).get(
      "/api/doctors?sort=fee&page=2&pageSize=2",
    );
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(4);
    expect(res.body.page).toBe(2);
    expect(res.body.pageSize).toBe(2);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0].nameAr).toBe("د. مريم أحمد");
  });

  it("returns 400 VALIDATION_ERROR with fields map for invalid query params", async () => {
    const res = await request(app).get(
      "/api/doctors?specialtyId=bad&maxFee=-10&sort=invalid&page=0&pageSize=25",
    );

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("specialtyId");
    expect(res.body.error.fields).toHaveProperty("maxFee");
    expect(res.body.error.fields).toHaveProperty("sort");
    expect(res.body.error.fields).toHaveProperty("page");
    expect(res.body.error.fields).toHaveProperty("pageSize");
  });
});

describe("GET /api/doctors/:id", () => {
  it("returns doctor details including weeklySchedule", async () => {
    const { docEarliest } = await seedFixture();
    const res = await request(app).get(
      `/api/doctors/${String(docEarliest._id)}`,
    );

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(String(docEarliest._id));
    expect(res.body.weeklySchedule).toHaveLength(1);
    expect(res.body.weeklySchedule[0].startTime).toBe("10:00");
  });

  it("returns 404 NOT_FOUND for malformed, unknown, or inactive doctor id", async () => {
    const { docInactive } = await seedFixture();

    const malformed = await request(app).get("/api/doctors/not-valid-id");
    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe("NOT_FOUND");

    const unknown = await request(app).get(
      `/api/doctors/${String(new Types.ObjectId())}`,
    );
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");

    const inactive = await request(app).get(
      `/api/doctors/${String(docInactive._id)}`,
    );
    expect(inactive.status).toBe(404);
    expect(inactive.body.error.code).toBe("NOT_FOUND");
  });
});

describe("GET /api/doctors/:id/slots", () => {
  it("returns available slots and excludes confirmed appointments", async () => {
    const { docEarliest } = await seedFixture();

    const initialRes = await request(app).get(
      `/api/doctors/${String(docEarliest._id)}/slots`,
    );
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.days).toHaveLength(1);
    expect(initialRes.body.days[0].slots).toHaveLength(4);

    const firstSlotIso: string = initialRes.body.days[0].slots[0].startsAt;
    const secondSlotIso: string = initialRes.body.days[0].slots[1].startsAt;

    await Appointment.insertMany([
      {
        code: "ABCD2345",
        doctor: docEarliest._id,
        patientName: "مريض مؤكد",
        patientPhone: "01012345678",
        startsAt: new Date(firstSlotIso),
        endsAt: new Date(new Date(firstSlotIso).getTime() + 30 * 60 * 1000),
        status: "confirmed",
        paymentMethod: "cash",
        paymentStatus: "pending",
      },
      {
        code: "EFGH6789",
        doctor: docEarliest._id,
        patientName: "مريض ملغي",
        patientPhone: "01012345679",
        startsAt: new Date(secondSlotIso),
        endsAt: new Date(new Date(secondSlotIso).getTime() + 30 * 60 * 1000),
        status: "cancelled",
        paymentMethod: "cash",
        paymentStatus: "pending",
        cancelledAt: new Date(),
        cancelledBy: "patient",
      },
    ]);

    const afterBookingRes = await request(app).get(
      `/api/doctors/${String(docEarliest._id)}/slots`,
    );
    expect(afterBookingRes.status).toBe(200);
    const remainingSlots = afterBookingRes.body.days[0].slots.map(
      (s: { startsAt: string }) => s.startsAt,
    );
    expect(remainingSlots).toHaveLength(3);
    expect(remainingSlots).not.toContain(firstSlotIso);
    expect(remainingSlots).toContain(secondSlotIso);
  });

  it("returns 404 NOT_FOUND for malformed or unknown doctor id", async () => {
    const malformed = await request(app).get("/api/doctors/bad-id/slots");
    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe("NOT_FOUND");

    const unknown = await request(app).get(
      `/api/doctors/${String(new Types.ObjectId())}/slots`,
    );
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");
  });
});
