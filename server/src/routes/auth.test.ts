import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { User } from "../models/User.js";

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
  api = createApp();
});

describe("POST /api/auth/register", () => {
  it("creates a patient with a hashed password and returns no password hash", async () => {
    const res = await request(api).post("/api/auth/register").send({
      name: "مريض جديد",
      email: "Patient@Example.com",
      password: "StrongPass123",
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: "مريض جديد",
      email: "patient@example.com",
      role: "patient",
      isActive: true,
    });
    expect(res.body.user).not.toHaveProperty("passwordHash");

    const stored = await User.findById(res.body.user.id);
    expect(stored?.role).toBe("patient");
    expect(stored?.passwordHash).not.toBe("StrongPass123");
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("returns 400 VALIDATION_ERROR with field messages for invalid input", async () => {
    const res = await request(api).post("/api/auth/register").send({
      name: "س",
      email: "not-an-email",
      password: "short",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("name");
    expect(res.body.error.fields).toHaveProperty("email");
    expect(res.body.error.fields).toHaveProperty("password");
  });

  it("sets the same token cookie on registration as on login", async () => {
    const res = await request(api).post("/api/auth/register").send({
      name: "مريض جديد",
      email: "cookie@example.com",
      password: "StrongPass123",
    });

    const cookies = res.headers["set-cookie"] as unknown as
      string[] | undefined;
    const tokenCookie = cookies?.find((cookie) => cookie.startsWith("token="));
    expect(tokenCookie).toMatch(/HttpOnly/i);
    expect(tokenCookie).toMatch(/SameSite=Lax/i);
  });

  it("rejects an attempt to register as privileged roles", async () => {
    for (const role of ["doctor", "employee", "admin"]) {
      const res = await request(api)
        .post("/api/auth/register")
        .send({
          name: "مريض جديد",
          email: `${role}@example.com`,
          password: "StrongPass123",
          role,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.fields).toHaveProperty("role");
    }
    expect(await User.countDocuments()).toBe(0);
  });

  it("returns 409 EMAIL_TAKEN for a duplicate email", async () => {
    await request(api).post("/api/auth/register").send({
      name: "المريض الأول",
      email: "duplicate@example.com",
      password: "StrongPass123",
    });

    const res = await request(api).post("/api/auth/register").send({
      name: "المريض الثاني",
      email: "DUPLICATE@example.com",
      password: "StrongPass123",
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });
});

async function registerFixture(): Promise<string> {
  const res = await request(api).post("/api/auth/register").send({
    name: "مريض الدخول",
    email: "login@example.com",
    password: "StrongPass123",
  });
  return res.body.user.id as string;
}

describe("POST /api/auth/login", () => {
  it("returns the user and an httpOnly sameSite=lax seven-day token cookie", async () => {
    await registerFixture();

    const res = await request(api).post("/api/auth/login").send({
      email: "LOGIN@example.com",
      password: "StrongPass123",
    });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: "مريض الدخول",
      email: "login@example.com",
      role: "patient",
      isActive: true,
    });
    const cookies = res.headers["set-cookie"] as unknown as
      string[] | undefined;
    const tokenCookie = cookies?.find((cookie) => cookie.startsWith("token="));
    expect(tokenCookie).toMatch(/token=.+/);
    expect(tokenCookie).toMatch(/HttpOnly/i);
    expect(tokenCookie).toMatch(/SameSite=Lax/i);
    expect(tokenCookie).toMatch(/Max-Age=604800/);
  });

  it("returns the same 401 error for unknown email and wrong password", async () => {
    await registerFixture();

    const unknown = await request(api).post("/api/auth/login").send({
      email: "missing@example.com",
      password: "StrongPass123",
    });
    const wrongPassword = await request(api).post("/api/auth/login").send({
      email: "login@example.com",
      password: "AnotherPass123",
    });

    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(wrongPassword.body.error.message).toBe(unknown.body.error.message);
  });

  it("logs in a seeded account with a short password", async () => {
    await User.create({
      name: "مدير النظام",
      email: "short@example.com",
      passwordHash: await bcrypt.hash("short", 10),
      role: "admin",
    });

    const res = await request(api)
      .post("/api/auth/login")
      .send({ email: "short@example.com", password: "short" });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("admin");
  });

  it("returns 400 VALIDATION_ERROR when the email is malformed", async () => {
    const res = await request(api)
      .post("/api/auth/login")
      .send({ email: "bad", password: "StrongPass123" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("email");
  });

  it("returns 401 for a wrong password even when it is short", async () => {
    await registerFixture();

    const res = await request(api)
      .post("/api/auth/login")
      .send({ email: "login@example.com", password: "no" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("returns 429 RATE_LIMITED after ten attempts in fifteen minutes", async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const res = await request(api).post("/api/auth/login").send({
        email: "missing@example.com",
        password: "StrongPass123",
      });
      expect(res.status).toBe(401);
    }

    const limited = await request(api).post("/api/auth/login").send({
      email: "missing@example.com",
      password: "StrongPass123",
    });

    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe("RATE_LIMITED");
  });
});

describe("GET /api/auth/me and POST /api/auth/logout", () => {
  it("returns the authenticated user from the token cookie", async () => {
    await registerFixture();
    const agent = request.agent(api);
    await agent
      .post("/api/auth/login")
      .send({ email: "login@example.com", password: "StrongPass123" });

    const res = await agent.get("/api/auth/me");

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("login@example.com");
    expect(res.body.user).not.toHaveProperty("passwordHash");
  });

  it("rejects missing or tampered cookies with 401 UNAUTHENTICATED", async () => {
    await registerFixture();

    const missing = await request(api).get("/api/auth/me");
    const tampered = await request(api)
      .get("/api/auth/me")
      .set("Cookie", "token=not-a-real-token");

    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe("UNAUTHENTICATED");
    expect(tampered.status).toBe(401);
    expect(tampered.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("clears the token cookie so protected routes reject the next request", async () => {
    await registerFixture();
    const agent = request.agent(api);
    await agent
      .post("/api/auth/login")
      .send({ email: "login@example.com", password: "StrongPass123" });

    const logout = await agent.post("/api/auth/logout");
    const me = await agent.get("/api/auth/me");

    expect(logout.status).toBe(200);
    const cookies = logout.headers["set-cookie"] as unknown as
      string[] | undefined;
    const clearedCookie = cookies?.find((cookie) =>
      cookie.startsWith("token="),
    );
    expect(clearedCookie).toMatch(/token=;/);
    expect(clearedCookie).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(me.status).toBe(401);
  });

  it("clears a forged cookie without granting access to protected routes", async () => {
    const logout = await request(api)
      .post("/api/auth/logout")
      .set("Cookie", "token=forged-token");
    const me = await request(api)
      .get("/api/auth/me")
      .set("Cookie", "token=forged-token");

    expect(logout.status).toBe(200);
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe("UNAUTHENTICATED");
  });
});
