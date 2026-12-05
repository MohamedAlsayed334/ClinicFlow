import { MemoryStore, rateLimit } from "express-rate-limit";
import { ar } from "../content/ar.js";
import { AppError } from "../utils/errors.js";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

export const loginRateLimiterStore = new MemoryStore();

export const loginRateLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: MAX_LOGIN_ATTEMPTS,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  store: loginRateLimiterStore,
  handler: (_req, _res, next) => {
    next(new AppError(429, "RATE_LIMITED", ar.rateLimited));
  },
});
