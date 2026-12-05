import { Router } from "express";
import {
  checkInAppointmentHandler,
  listEmployeeAppointmentsHandler,
  recordCashPaymentHandler,
} from "../controllers/employeeController.js";
import { requireEmployee } from "../middleware/auth.js";

export function createEmployeeRouter(): Router {
  const router = Router();
  router.get(
    "/employee/appointments",
    requireEmployee,
    listEmployeeAppointmentsHandler,
  );
  router.post(
    "/employee/appointments/:code/check-in",
    requireEmployee,
    checkInAppointmentHandler,
  );
  router.post(
    "/employee/appointments/:code/payment",
    requireEmployee,
    recordCashPaymentHandler,
  );
  return router;
}
