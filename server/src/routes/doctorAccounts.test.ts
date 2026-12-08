import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { User, UserRole } from "../models/User.js";
import { Doctor } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";

const PASSWORD = "StrongPass123";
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

async function createDoctor() {
  const specialty = await Specialty.create({ nameAr: "أطفال" });
  const area = await Area.create({ nameAr: "مدينة نصر" });
  return Doctor.create({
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
    weeklySchedule: [],
  });
}

async function postAs(
  email: string,
  doctorId: string,
  body: Record<string, string>,
) {
  const agent = request.agent(api);
  await agent.post("/api/auth/login").send({ email, password: PASSWORD });
  return agent.post(`/api/admin/doctors/${doctorId}/account`).send(body);
}

describe("POST /api/admin/doctors/:id/account", () => {
  it("creates a doctor account linked to the profile without exposing the hash", async () => {
    await createUser("admin@example.com", "admin");
    const doctor = await createDoctor();

    const res = await postAs("admin@example.com", String(doctor._id), {
      email: "doctor@example.com",
      password: PASSWORD,
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: "د. مريم أحمد",
      email: "doctor@example.com",
      role: "doctor",
      isActive: true,
    });
    expect(res.body.user).not.toHaveProperty("passwordHash");

    const user = await User.findOne({ email: "doctor@example.com" });
    expect(user?.role).toBe("doctor");
    expect(user?.passwordHash).not.toBe(PASSWORD);
    expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);

    const updatedDoctor = await Doctor.findById(doctor._id);
    expect(String(updatedDoctor?.userId)).toBe(String(user?._id));
  });

  it("rejects unauthenticated and non-admin callers", async () => {
    const doctor = await createDoctor();
    await createUser("patient@example.com", "patient");
    await createUser("employee@example.com", "employee");
    await createUser("existing-doctor@example.com", "doctor");
    await createUser("admin@example.com", "admin");

    const body = { email: "new-doctor@example.com", password: PASSWORD };
    const unauthenticated = await request(api)
      .post(`/api/admin/doctors/${String(doctor._id)}/account`)
      .send(body);
    const patient = await postAs(
      "patient@example.com",
      String(doctor._id),
      body,
    );
    const employee = await postAs(
      "employee@example.com",
      String(doctor._id),
      body,
    );
    const existingDoctor = await postAs(
      "existing-doctor@example.com",
      String(doctor._id),
      body,
    );
    const admin = await postAs("admin@example.com", String(doctor._id), body);

    expect(unauthenticated.status).toBe(401);
    expect(patient.status).toBe(403);
    expect(employee.status).toBe(403);
    expect(existingDoctor.status).toBe(403);
    expect(admin.status).toBe(201);
    expect(await User.countDocuments()).toBe(5);
  });

  it("returns 400 VALIDATION_ERROR for invalid email or password", async () => {
    await createUser("admin@example.com", "admin");
    const doctor = await createDoctor();

    const res = await postAs("admin@example.com", String(doctor._id), {
      email: "invalid-email",
      password: "short",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("email");
    expect(res.body.error.fields).toHaveProperty("password");
  });

  it("returns 404 NOT_FOUND for malformed or unknown doctor ids", async () => {
    await createUser("admin@example.com", "admin");
    const body = { email: "doctor@example.com", password: PASSWORD };

    const malformed = await postAs("admin@example.com", "not-an-id", body);
    const unknown = await postAs(
      "admin@example.com",
      String(new mongoose.Types.ObjectId()),
      body,
    );

    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe("NOT_FOUND");
    expect(unknown.status).toBe(404);
  });

  it("returns 409 EMAIL_TAKEN for an email already in use", async () => {
    await createUser("admin@example.com", "admin");
    await createUser("taken@example.com", "patient");
    const doctor = await createDoctor();

    const res = await postAs("admin@example.com", String(doctor._id), {
      email: "TAKEN@example.com",
      password: PASSWORD,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("returns 409 DOCTOR_ACCOUNT_EXISTS when linking twice", async () => {
    await createUser("admin@example.com", "admin");
    const doctor = await createDoctor();
    const body = { email: "doctor@example.com", password: PASSWORD };

    const first = await postAs("admin@example.com", String(doctor._id), body);
    const second = await postAs("admin@example.com", String(doctor._id), body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("DOCTOR_ACCOUNT_EXISTS");
    expect(await User.countDocuments({ role: "doctor" })).toBe(1);
  });
});
