import { Router } from "express";
import {
  cancelGuestAppointmentHandler,
  cancelMyAppointmentHandler,
  createAppointmentHandler,
  listMyAppointmentsHandler,
  lookupAppointmentHandler,
} from "../controllers/appointmentsController.js";
import { optionalAuth, requireAuth } from "../middleware/authMiddleware.js";
import { guestAppointmentsRateLimiter } from "../middleware/rateLimitMiddleware.js";

export const appointmentsRouter = Router();

appointmentsRouter.post(
  "/appointments",
  optionalAuth,
  createAppointmentHandler,
);
appointmentsRouter.get(
  "/appointments/lookup",
  guestAppointmentsRateLimiter,
  lookupAppointmentHandler,
);
appointmentsRouter.post(
  "/appointments/cancel",
  guestAppointmentsRateLimiter,
  cancelGuestAppointmentHandler,
);
appointmentsRouter.get(
  "/me/appointments",
  requireAuth,
  listMyAppointmentsHandler,
);
appointmentsRouter.post(
  "/me/appointments/:code/cancel",
  requireAuth,
  cancelMyAppointmentHandler,
);
