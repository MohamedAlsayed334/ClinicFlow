import { Router } from "express";
import {
  bookForPatientHandler,
  checkInAppointmentHandler,
  listEmployeeAppointmentsHandler,
  markNoShowHandler,
  recordCashPaymentHandler,
  rescheduleDeskAppointmentHandler,
} from "../controllers/employeeController.js";
import { requireEmployee } from "../middleware/auth.js";

export function createEmployeeRouter(): Router {
  const router = Router();
  router.get(
    "/employee/appointments",
    requireEmployee,
    listEmployeeAppointmentsHandler,
  );
  router.post("/employee/appointments", requireEmployee, bookForPatientHandler);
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
  router.post(
    "/employee/appointments/:code/reschedule",
    requireEmployee,
    rescheduleDeskAppointmentHandler,
  );
  router.post(
    "/employee/appointments/:code/no-show",
    requireEmployee,
    markNoShowHandler,
  );
  return router;
}
