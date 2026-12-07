import { Router } from "express";
import {
  loginHandler,
  logoutHandler,
  meHandler,
  registerHandler,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  loginRateLimiter,
  registerRateLimiter,
} from "../middleware/rateLimitMiddleware.js";

export const authRouter = Router();

authRouter.post("/auth/register", registerRateLimiter, registerHandler);
authRouter.post("/auth/login", loginRateLimiter, loginHandler);
authRouter.post("/auth/logout", logoutHandler);
authRouter.get("/auth/me", requireAuth, meHandler);
