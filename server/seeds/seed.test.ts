import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "../src/config/env.js";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Doctor } from "../src/models/Doctor.js";
import { Appointment } from "../src/models/Appointment.js";
import { Payment } from "../src/models/Payment.js";
import { Visit } from "../src/models/Visit.js";
import { Prescription } from "../src/models/Prescription.js";
import { StripeWebhookEvent } from "../src/models/StripeWebhookEvent.js";
import { runSeed, SEED_DOCTOR_EMAIL } from "./seed.js";

const ADMIN_EMAIL = "admin@clinic.example";
const ADMIN_PASSWORD = "AdminPass123";
const EMPLOYEE_EMAIL = "employee@clinic.example";
const EMPLOYEE_PASSWORD = "EmployeePass123";

let mongoServer: MongoMemoryServer;
const originalEnv = { ...env };

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  env.MONGODB_URI = mongoServer.getUri();
  env.ADMIN_EMAIL = ADMIN_EMAIL;
  env.ADMIN_PASSWORD = ADMIN_PASSWORD;
  env.EMPLOYEE_EMAIL = EMPLOYEE_EMAIL;
  env.EMPLOYEE_PASSWORD = EMPLOYEE_PASSWORD;
});

afterAll(async () => {
  Object.assign(env, originalEnv);
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe("seed staff accounts", () => {
  it("seeds admin and employee from env and both can log in", async () => {
    await runSeed();
    const api = createApp();

    const admin = await User.findOne({ email: ADMIN_EMAIL });
    const employee = await User.findOne({ email: EMPLOYEE_EMAIL });
    expect(admin?.role).toBe("admin");
    expect(employee?.role).toBe("employee");
    expect(admin?.passwordHash).not.toBe(ADMIN_PASSWORD);
    expect(employee?.passwordHash).not.toBe(EMPLOYEE_PASSWORD);

    const adminLogin = await request(api)
      .post("/api/auth/login")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const employeeLogin = await request(api)
      .post("/api/auth/login")
      .send({ email: EMPLOYEE_EMAIL, password: EMPLOYEE_PASSWORD });

    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe("admin");
    expect(employeeLogin.status).toBe(200);
    expect(employeeLogin.body.user.role).toBe("employee");
    expect(await User.countDocuments({ role: "doctor" })).toBe(1);
    expect(await User.countDocuments({ role: "patient" })).toBe(2);
  }, 15_000);

  it("seeds every model with the expected spread", async () => {
    await runSeed();

    expect(await Doctor.countDocuments()).toBe(24);
    expect(
      await Doctor.countDocuments({ "timeOff.0": { $exists: true } }),
    ).toBe(1);
    expect(await Visit.countDocuments()).toBe(2);
    expect(await Prescription.countDocuments()).toBe(3);
    expect(await StripeWebhookEvent.countDocuments()).toBe(2);

    const paymentStatuses = (await Payment.distinct("status")).sort();
    expect(paymentStatuses).toEqual([
      "failed",
      "paid",
      "pending",
      "refund_pending",
      "refunded",
    ]);
    const appointmentStatuses = (await Appointment.distinct("status")).sort();
    expect(appointmentStatuses).toEqual(["cancelled", "confirmed", "no_show"]);

    const doctorUser = await User.findOne({ email: SEED_DOCTOR_EMAIL });
    expect(doctorUser?.role).toBe("doctor");
    expect(await Doctor.countDocuments({ userId: doctorUser?._id })).toBe(1);
  }, 15_000);

  it("is idempotent for staff accounts", async () => {
    await runSeed();
    await runSeed();

    expect(await User.countDocuments({ email: ADMIN_EMAIL })).toBe(1);
    expect(await User.countDocuments({ email: EMPLOYEE_EMAIL })).toBe(1);
  });

  it("rejects a seed run when employee credentials are missing", async () => {
    env.EMPLOYEE_EMAIL = "";
    await expect(runSeed()).rejects.toThrow(
      "EMPLOYEE_EMAIL and EMPLOYEE_PASSWORD must be set in environment",
    );
  });
});
