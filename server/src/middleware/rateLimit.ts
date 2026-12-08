import { rateLimit, RateLimitRequestHandler } from "express-rate-limit";
import { ar } from "../content/ar.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

interface RateLimiterOptions {
  windowMs: number;
  limit: number;
}

export function createRateLimiter({
  windowMs,
  limit,
}: RateLimiterOptions): RateLimitRequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: false,
    legacyHeaders: false,
    validate: { trustProxy: false },
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: "RATE_LIMITED", message: ar.rateLimited },
      });
    },
  });
}

export function createRegisterRateLimiter(): RateLimitRequestHandler {
  return createRateLimiter({ windowMs: ONE_HOUR, limit: 20 });
}

export function createGuestBookingRateLimiter(): RateLimitRequestHandler {
  return createRateLimiter({ windowMs: FIFTEEN_MINUTES, limit: 30 });
}

export function createGuestLookupRateLimiter(): RateLimitRequestHandler {
  return createRateLimiter({ windowMs: FIFTEEN_MINUTES, limit: 20 });
}

export function createGuestCancelRateLimiter(): RateLimitRequestHandler {
  return createRateLimiter({ windowMs: FIFTEEN_MINUTES, limit: 10 });
}

export function createCheckoutRateLimiter(): RateLimitRequestHandler {
  return createRateLimiter({ windowMs: FIFTEEN_MINUTES, limit: 10 });
}
