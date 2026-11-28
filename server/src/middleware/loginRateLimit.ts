import { rateLimit, RateLimitRequestHandler } from "express-rate-limit";
import { ar } from "../content/ar.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export function createLoginRateLimiter(): RateLimitRequestHandler {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: MAX_ATTEMPTS,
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
