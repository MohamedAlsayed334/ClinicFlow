import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import express, { NextFunction, Request, Response } from "express";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import bcrypt from "bcrypt";
import cookieParser from "cookie-parser";
import { app } from "../app.js";
import { env } from "../config/env.js";
import { ar } from "../content/ar.js";
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
} from "../middleware/authMiddleware.js";
import { errorHandler } from "../middleware/errorHandler.js";
import {
  loginRateLimiterStore,
  registerRateLimiterStore,
} from "../middleware/rateLimitMiddleware.js";
import { User } from "../models/User.js";
import { getAuthCookieOptions } from "../services/authService.js";

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await User.init();
});

afterAll(async () => {
  loginRateLimiterStore.shutdown();
  registerRateLimiterStore.shutdown();
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await User.deleteMany({});
  await loginRateLimiterStore.resetAll();
  await registerRateLimiterStore.resetAll();
});

function extractTokenCookieHeader(res: request.Response): string {
  const setCookie = res.headers["set-cookie"];
  const cookies = Array.isArray(setCookie)
    ? setCookie
    : setCookie
      ? [setCookie]
      : [];
  const tokenCookie = cookies.find((c) => c.startsWith("token="));
  expect(tokenCookie).toBeDefined();
  return tokenCookie ?? "";
}

function buildGuardTestApp(): express.Express {
  const guardApp = express();
  guardApp.use(cookieParser());
  guardApp.use(express.json());
  guardApp.get("/optional", optionalAuth, (req: Request, res: Response) => {
    res.json({ authUser: req.authUser ?? null });
  });
  guardApp.get("/protected", requireAuth, (req: Request, res: Response) => {
    res.json({ authUser: req.authUser });
  });
  guardApp.get(
    "/admin-only",
    requireAuth,
    requireAdmin,
    (req: Request, res: Response) => {
      res.json({ ok: true, role: req.authUser?.role });
    },
  );
  guardApp.get(
    "/admin-direct",
    requireAdmin,
    (_req: Request, res: Response, _next: NextFunction) => {
      res.json({ ok: true });
    },
  );
  guardApp.use(errorHandler);
  return guardApp;
}

describe("Auth endpoints", () => {
  it("registers a patient, lowercases email, sets httpOnly cookie, and hides passwordHash", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "  أحمد محمد  ",
      email: "  Ahmed@Example.COM ",
      password: "Password123",
      role: "admin",
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: "أحمد محمد",
      email: "ahmed@example.com",
      role: "patient",
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");

    const cookieHeader = extractTokenCookieHeader(res);
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=Lax");
    expect(cookieHeader).toContain("Max-Age=604800");
    expect(cookieHeader).not.toContain("Secure");

    const dbUser = await User.findById(res.body.user.id).lean();
    expect(dbUser).not.toBeNull();
    expect(dbUser?.role).toBe("patient");
    expect(dbUser?.passwordHash).not.toBe("Password123");
    expect(
      await bcrypt.compare("Password123", dbUser?.passwordHash ?? ""),
    ).toBe(true);
  });

  it("sets secure cookie flag only in production", () => {
    const originalEnv = env.NODE_ENV;
    env.NODE_ENV = "development";
    expect(getAuthCookieOptions().secure).toBe(false);
    env.NODE_ENV = "production";
    expect(getAuthCookieOptions().secure).toBe(true);
    env.NODE_ENV = originalEnv;
  });

  it("returns 400 VALIDATION_ERROR with fields map on invalid registration input", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "أ",
      email: "not-an-email",
      password: "123",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toEqual({
      name: ar.invalidName,
      email: ar.invalidEmail,
      password: ar.invalidPassword,
    });
  });

  it("returns 409 EMAIL_TAKEN for duplicate email regardless of case", async () => {
    await request(app).post("/api/auth/register").send({
      name: "سارة علي",
      email: "sara@example.com",
      password: "Password123",
    });

    const duplicate = await request(app).post("/api/auth/register").send({
      name: "سارة أخرى",
      email: "SARA@example.com",
      password: "Password456",
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toEqual({
      code: "EMAIL_TAKEN",
      message: ar.emailTaken,
    });
  });

  it("logs in, accesses /api/auth/me without passwordHash, and logs out", async () => {
    const agent = request.agent(app);

    await agent.post("/api/auth/register").send({
      name: "كريم حسن",
      email: "karim@example.com",
      password: "Password123",
    });

    const logoutBeforeLogin = await agent.post("/api/auth/logout");
    expect(logoutBeforeLogin.status).toBe(204);

    const meAfterLogout = await agent.get("/api/auth/me");
    expect(meAfterLogout.status).toBe(401);
    expect(meAfterLogout.body.error.code).toBe("UNAUTHENTICATED");

    const loginRes = await agent.post("/api/auth/login").send({
      email: "KARIM@Example.com",
      password: "Password123",
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user).toEqual({
      id: expect.any(String),
      name: "كريم حسن",
      email: "karim@example.com",
      role: "patient",
    });
    expect(loginRes.body.user.passwordHash).toBeUndefined();
    extractTokenCookieHeader(loginRes);

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toEqual({
      id: loginRes.body.user.id,
      name: "كريم حسن",
      email: "karim@example.com",
      role: "patient",
    });
    expect(meRes.body.user.passwordHash).toBeUndefined();

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(204);
    const clearedCookie = extractTokenCookieHeader(logoutRes);
    expect(clearedCookie).toContain("token=;");

    const meFinal = await agent.get("/api/auth/me");
    expect(meFinal.status).toBe(401);
  });

  it("returns 401 INVALID_CREDENTIALS with the same message for wrong email and wrong password", async () => {
    await request(app).post("/api/auth/register").send({
      name: "منى طارق",
      email: "mona@example.com",
      password: "Password123",
    });

    const wrongEmail = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "Password123",
    });

    const wrongPassword = await request(app).post("/api/auth/login").send({
      email: "mona@example.com",
      password: "WrongPassword",
    });

    expect(wrongEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(wrongEmail.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(wrongPassword.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(wrongEmail.body.error.message).toBe(
      wrongPassword.body.error.message,
    );
  });

  it("runs a bcrypt comparison against a dummy hash when the email is unknown", async () => {
    const compareSpy = vi.spyOn(bcrypt, "compare");

    try {
      const res = await request(app).post("/api/auth/login").send({
        email: "missing@example.com",
        password: "Password123",
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: "INVALID_CREDENTIALS",
        message: ar.invalidCredentials,
      });
      expect(compareSpy).toHaveBeenCalledTimes(1);
      expect(compareSpy).toHaveBeenCalledWith(
        "Password123",
        expect.stringMatching(/^\$2[aby]\$10\$/),
      );
    } finally {
      compareSpy.mockRestore();
    }
  });

  it("returns 401 UNAUTHENTICATED on /api/auth/me when token is missing or invalid", async () => {
    const noToken = await request(app).get("/api/auth/me");
    expect(noToken.status).toBe(401);
    expect(noToken.body.error.code).toBe("UNAUTHENTICATED");

    const badToken = await request(app)
      .get("/api/auth/me")
      .set("Cookie", "token=not.a.valid.jwt");
    expect(badToken.status).toBe(401);
    expect(badToken.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rate limits only failed login attempts after 10 failures per 15 minutes", async () => {
    for (let i = 0; i < 10; i += 1) {
      const attempt = await request(app).post("/api/auth/login").send({
        email: "missing@example.com",
        password: "Password123",
      });
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(app).post("/api/auth/login").send({
      email: "missing@example.com",
      password: "Password123",
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toEqual({
      code: "RATE_LIMITED",
      message: ar.rateLimited,
    });
  });

  it("does not count successful logins toward the login rate limit", async () => {
    await request(app).post("/api/auth/register").send({
      name: "سعيد حسن",
      email: "saeed@example.com",
      password: "Password123",
    });

    for (let i = 0; i < 10; i += 1) {
      const success = await request(app).post("/api/auth/login").send({
        email: "saeed@example.com",
        password: "Password123",
      });
      expect(success.status).toBe(200);
    }

    const failed = await request(app).post("/api/auth/login").send({
      email: "saeed@example.com",
      password: "WrongPassword",
    });
    expect(failed.status).toBe(401);
    expect(failed.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("rate limits registration after 20 requests per hour without affecting login", async () => {
    const registered = await request(app).post("/api/auth/register").send({
      name: "مريض مسجل",
      email: "registered@example.com",
      password: "Password123",
    });
    expect(registered.status).toBe(201);

    for (let i = 0; i < 19; i += 1) {
      const invalid = await request(app).post("/api/auth/register").send({
        name: "أ",
        email: "not-an-email",
        password: "1",
      });
      expect(invalid.status).toBe(400);
    }

    const blocked = await request(app).post("/api/auth/register").send({
      name: "مريض محجوب",
      email: "blocked@example.com",
      password: "Password123",
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toEqual({
      code: "RATE_LIMITED",
      message: ar.rateLimited,
    });

    const login = await request(app).post("/api/auth/login").send({
      email: "registered@example.com",
      password: "Password123",
    });
    expect(login.status).toBe(200);
  });
});

describe("Auth middlewares", () => {
  it("enforces optionalAuth, requireAuth, and requireAdmin using verified token and database role", async () => {
    const guardApp = buildGuardTestApp();

    const guestOptional = await request(guardApp).get("/optional");
    expect(guestOptional.status).toBe(200);
    expect(guestOptional.body.authUser).toBeNull();

    const guestProtected = await request(guardApp).get("/protected");
    expect(guestProtected.status).toBe(401);

    const guestAdminDirect = await request(guardApp).get("/admin-direct");
    expect(guestAdminDirect.status).toBe(401);

    const patientRes = await request(app).post("/api/auth/register").send({
      name: "مريض عادي",
      email: "patient@example.com",
      password: "Password123",
    });
    const patientCookie = extractTokenCookieHeader(patientRes).split(";")[0];

    const patientOptional = await request(guardApp)
      .get("/optional")
      .set("Cookie", patientCookie);
    expect(patientOptional.status).toBe(200);
    expect(patientOptional.body.authUser.role).toBe("patient");

    const patientAdmin = await request(guardApp)
      .get("/admin-only")
      .set("Cookie", patientCookie);
    expect(patientAdmin.status).toBe(403);
    expect(patientAdmin.body.error.code).toBe("FORBIDDEN");

    const adminHash = await bcrypt.hash("AdminPass123", 10);
    const adminUser = await User.create({
      name: "المدير",
      email: "admin@example.com",
      passwordHash: adminHash,
      role: "admin",
    });

    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@example.com",
      password: "AdminPass123",
    });
    const adminCookie = extractTokenCookieHeader(adminLogin).split(";")[0];

    const adminAllowed = await request(guardApp)
      .get("/admin-only")
      .set("Cookie", adminCookie);
    expect(adminAllowed.status).toBe(200);
    expect(adminAllowed.body).toEqual({ ok: true, role: "admin" });

    await User.updateOne({ _id: adminUser._id }, { $set: { role: "patient" } });
    const downgradedAdmin = await request(guardApp)
      .get("/admin-only")
      .set("Cookie", adminCookie);
    expect(downgradedAdmin.status).toBe(401);
  });
});
