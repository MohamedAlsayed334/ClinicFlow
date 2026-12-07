import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { ar } from "../content/ar.js";

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;

beforeAll(() => {
  api = createApp();
});

afterAll(async () => {
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("GET /api/health", () => {
  it("returns status ok when the database is connected", async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    const res = await request(api).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", message: ar.serverHealthy });

    await mongoose.disconnect();
  });

  it("returns 503 when the database is not connected", async () => {
    const res = await request(api).get("/api/health");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: "error",
      message: ar.serverUnavailable,
    });
  });
});
