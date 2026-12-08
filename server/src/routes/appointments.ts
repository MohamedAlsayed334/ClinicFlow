import { Router } from "express";
import {
  bookAppointmentHandler,
  cancelGuestAppointmentHandler,
  cancelMyAppointmentHandler,
  listMyAppointmentsHandler,
  lookupAppointmentHandler,
  rescheduleGuestAppointmentHandler,
} from "../controllers/appointmentsController.js";
import { requirePatient } from "../middleware/auth.js";
import {
  createGuestBookingRateLimiter,
  createGuestCancelRateLimiter,
  createGuestLookupRateLimiter,
} from "../middleware/rateLimit.js";

export function createAppointmentsRouter(): Router {
  const router = Router();
  router.post(
    "/appointments",
    createGuestBookingRateLimiter(),
    bookAppointmentHandler,
  );
  router.get(
    "/appointments/lookup",
    createGuestLookupRateLimiter(),
    lookupAppointmentHandler,
  );
  router.post(
    "/appointments/cancel",
    createGuestCancelRateLimiter(),
    cancelGuestAppointmentHandler,
  );
  router.post(
    "/appointments/reschedule",
    createGuestCancelRateLimiter(),
    rescheduleGuestAppointmentHandler,
  );
  router.get("/me/appointments", requirePatient, listMyAppointmentsHandler);
  router.post(
    "/me/appointments/:code/cancel",
    requirePatient,
    cancelMyAppointmentHandler,
  );
  return router;
}
