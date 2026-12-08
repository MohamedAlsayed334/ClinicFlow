import express from "express";
import type { RateLimitRequestHandler } from "express-rate-limit";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { ar } from "../content/ar.js";
import {
  createCheckoutRateLimiter,
  createGuestBookingRateLimiter,
  createGuestCancelRateLimiter,
  createGuestLookupRateLimiter,
  createRateLimiter,
  createRegisterRateLimiter,
} from "./rateLimit.js";

function buildProbeApp(limiter: RateLimitRequestHandler) {
  const app = express();
  app.get("/probe", limiter, (_req, res) => {
    res.json({ ok: true });
  });
  return app;
}

async function expectLimit(
  limiter: RateLimitRequestHandler,
  allowedRequests: number,
): Promise<void> {
  const app = buildProbeApp(limiter);

  for (let attempt = 0; attempt < allowedRequests; attempt += 1) {
    const response = await request(app).get("/probe");
    expect(response.status).toBe(200);
  }

  const blocked = await request(app).get("/probe");
  expect(blocked.status).toBe(429);
  expect(blocked.body.error.code).toBe("RATE_LIMITED");
  expect(blocked.body.error.message).toBe(ar.rateLimited);
}

describe("rate limit middleware", () => {
  it("allows requests up to the configured limit and then returns 429", async () => {
    await expectLimit(createRateLimiter({ windowMs: 60_000, limit: 2 }), 2);
  });

  it("limits guest bookings to 30 requests per window", async () => {
    await expectLimit(createGuestBookingRateLimiter(), 30);
  });

  it("limits guest lookups to 20 requests per window", async () => {
    await expectLimit(createGuestLookupRateLimiter(), 20);
  });

  it("limits guest cancellations to 10 requests per window", async () => {
    await expectLimit(createGuestCancelRateLimiter(), 10);
  });

  it("limits registrations to 20 requests per window", async () => {
    await expectLimit(createRegisterRateLimiter(), 20);
  });

  it("limits online checkout attempts to 10 requests per window", async () => {
    await expectLimit(createCheckoutRateLimiter(), 10);
  });
});
