import { Router } from "express";
import {
  bookAppointmentHandler,
  cancelGuestAppointmentHandler,
  cancelMyAppointmentHandler,
  listMyAppointmentsHandler,
  lookupAppointmentHandler,
} from "../controllers/appointmentsController.js";
import { requirePatient } from "../middleware/auth.js";

export function createAppointmentsRouter(): Router {
  const router = Router();
  router.post("/appointments", bookAppointmentHandler);
  router.get("/appointments/lookup", lookupAppointmentHandler);
  router.post("/appointments/cancel", cancelGuestAppointmentHandler);
  router.get("/me/appointments", requirePatient, listMyAppointmentsHandler);
  router.post(
    "/me/appointments/:code/cancel",
    requirePatient,
    cancelMyAppointmentHandler,
  );
  return router;
}
