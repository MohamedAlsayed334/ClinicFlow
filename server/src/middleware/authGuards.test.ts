import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { User, UserRole } from "../models/User.js";
import { errorHandler } from "./errorHandler.js";
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  requireDoctor,
  requireEmployee,
  requirePatient,
} from "./auth.js";
import { AUTH_COOKIE_NAME } from "../utils/cookie.js";
import { signAuthToken } from "../utils/token.js";

function createProbeApp(): express.Express {
  const probe = express();
  probe.use(cookieParser());
  probe.use(optionalAuth);

  probe.get("/optional", (req, res) => {
    res.json({ user: req.authUser ?? null });
  });
  probe.get("/auth", requireAuth, (req, res) => {
    res.json({ role: req.authUser?.role });
  });
  probe.get("/patient", requirePatient, (_req, res) => {
    res.json({ ok: true });
  });
  probe.get("/doctor", requireDoctor, (_req, res) => {
    res.json({ ok: true });
  });
  probe.get("/employee", requireEmployee, (_req, res) => {
    res.json({ ok: true });
  });
  probe.get("/admin", requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });

  probe.use(errorHandler);
  return probe;
}

const probe = createProbeApp();
let mongoServer: MongoMemoryServer;
const ids: Partial<Record<UserRole, string>> = {};

async function seedUser(role: UserRole): Promise<string> {
  const user = await User.create({
    name: role,
    email: `${role}@example.com`,
    passwordHash: await bcrypt.hash("StrongPass123", 10),
    role,
    isActive: true,
  });
  return String(user._id);
}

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
  for (const role of ["patient", "doctor", "employee", "admin"] as const) {
    ids[role] = await seedUser(role);
  }
});

function cookieFor(role: UserRole): string {
  return `${AUTH_COOKIE_NAME}=${signAuthToken({ id: ids[role] as string, role })}`;
}

describe("optionalAuth", () => {
  it("reads a valid token and ignores an invalid one", async () => {
    const authenticated = await request(probe)
      .get("/optional")
      .set("Cookie", cookieFor("patient"));
    const invalid = await request(probe)
      .get("/optional")
      .set("Cookie", `${AUTH_COOKIE_NAME}=invalid`);
    const missing = await request(probe).get("/optional");

    expect(authenticated.status).toBe(200);
    expect(authenticated.body.user).toEqual({
      sub: ids.patient,
      role: "patient",
    });
    expect(invalid.body.user).toBeNull();
    expect(missing.body.user).toBeNull();
  });
});

describe("role guards", () => {
  it("requireAuth accepts any authenticated role and rejects missing tokens", async () => {
    const patient = await request(probe)
      .get("/auth")
      .set("Cookie", cookieFor("patient"));
    const missing = await request(probe).get("/auth");
    const tampered = await request(probe)
      .get("/auth")
      .set("Cookie", `${AUTH_COOKIE_NAME}=not-a-token`);

    expect(patient.status).toBe(200);
    expect(patient.body.role).toBe("patient");
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe("UNAUTHENTICATED");
    expect(tampered.status).toBe(401);
  });

  it("requirePatient accepts only patients", async () => {
    const patient = await request(probe)
      .get("/patient")
      .set("Cookie", cookieFor("patient"));
    const doctor = await request(probe)
      .get("/patient")
      .set("Cookie", cookieFor("doctor"));

    expect(patient.status).toBe(200);
    expect(doctor.status).toBe(403);
    expect(doctor.body.error.code).toBe("FORBIDDEN");
  });

  it("requireDoctor accepts only doctors, not admins", async () => {
    const doctor = await request(probe)
      .get("/doctor")
      .set("Cookie", cookieFor("doctor"));
    const admin = await request(probe)
      .get("/doctor")
      .set("Cookie", cookieFor("admin"));

    expect(doctor.status).toBe(200);
    expect(admin.status).toBe(403);
  });

  it("requireEmployee accepts employees and admins only", async () => {
    const employee = await request(probe)
      .get("/employee")
      .set("Cookie", cookieFor("employee"));
    const admin = await request(probe)
      .get("/employee")
      .set("Cookie", cookieFor("admin"));
    const patient = await request(probe)
      .get("/employee")
      .set("Cookie", cookieFor("patient"));

    expect(employee.status).toBe(200);
    expect(admin.status).toBe(200);
    expect(patient.status).toBe(403);
  });

  it("requireAdmin accepts only admins", async () => {
    const admin = await request(probe)
      .get("/admin")
      .set("Cookie", cookieFor("admin"));
    const employee = await request(probe)
      .get("/admin")
      .set("Cookie", cookieFor("employee"));

    expect(admin.status).toBe(200);
    expect(employee.status).toBe(403);
  });
});
