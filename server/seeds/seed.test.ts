import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "../src/config/env.js";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { runSeed } from "./seed.js";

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
    expect(await User.countDocuments({ role: "doctor" })).toBe(0);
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
