import { Router } from "express";
import {
  loginHandler,
  logoutHandler,
  meHandler,
  registerHandler,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { createLoginRateLimiter } from "../middleware/loginRateLimit.js";
import { createRegisterRateLimiter } from "../middleware/rateLimit.js";

export function createAuthRouter(): Router {
  const router = Router();
  router.post("/auth/register", createRegisterRateLimiter(), registerHandler);
  router.post("/auth/login", createLoginRateLimiter(), loginHandler);
  router.post("/auth/logout", logoutHandler);
  router.get("/auth/me", requireAuth, meHandler);
  return router;
}
