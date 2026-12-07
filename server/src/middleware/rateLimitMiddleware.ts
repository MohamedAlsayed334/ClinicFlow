import { MemoryStore, rateLimit } from "express-rate-limit";
import { ar } from "../content/ar.js";
import { AppError } from "../utils/errors.js";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;
const MAX_GUEST_APPOINTMENT_REQUESTS = 30;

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

export const guestAppointmentsRateLimiterStore = new MemoryStore();

export const guestAppointmentsRateLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: MAX_GUEST_APPOINTMENT_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  store: guestAppointmentsRateLimiterStore,
  handler: (_req, _res, next) => {
    next(new AppError(429, "RATE_LIMITED", ar.rateLimited));
  },
});
