import { Router } from "express";
import { createDoctorAccountHandler } from "../controllers/adminController.js";
import {
  createAdminDoctorHandler,
  deleteAdminDoctorHandler,
  listAdminDoctorsHandler,
  permanentlyDeleteAdminDoctorHandler,
  replaceAdminDoctorScheduleHandler,
  replaceAdminDoctorTimeOffHandler,
  updateAdminDoctorHandler,
} from "../controllers/adminDoctorsController.js";
import {
  cancelAdminAppointmentHandler,
  listAdminAppointmentsHandler,
  markAdminNoShowHandler,
  rescheduleAdminAppointmentHandler,
} from "../controllers/adminAppointmentsController.js";
import {
  correctPaymentHandler,
  getPaymentHandler,
  listPaymentsHandler,
  retryRefundHandler,
} from "../controllers/adminPaymentsController.js";
import { getAdminMetricsHandler } from "../controllers/adminMetricsController.js";
import {
  createStaffHandler,
  deleteStaffHandler,
  listStaffHandler,
  resetStaffPasswordHandler,
  setStaffActiveHandler,
} from "../controllers/adminStaffController.js";
import { requireAdmin } from "../middleware/auth.js";

export function createAdminRouter(): Router {
  const router = Router();
  router.get("/admin/doctors", requireAdmin, listAdminDoctorsHandler);
  router.post("/admin/doctors", requireAdmin, createAdminDoctorHandler);
  router.patch("/admin/doctors/:id", requireAdmin, updateAdminDoctorHandler);
  router.put(
    "/admin/doctors/:id/schedule",
    requireAdmin,
    replaceAdminDoctorScheduleHandler,
  );
  router.put(
    "/admin/doctors/:id/time-off",
    requireAdmin,
    replaceAdminDoctorTimeOffHandler,
  );
  router.delete("/admin/doctors/:id", requireAdmin, deleteAdminDoctorHandler);
  router.delete(
    "/admin/doctors/:id/permanent",
    requireAdmin,
    permanentlyDeleteAdminDoctorHandler,
  );
  router.post(
    "/admin/doctors/:id/account",
    requireAdmin,
    createDoctorAccountHandler,
  );
  router.get("/admin/appointments", requireAdmin, listAdminAppointmentsHandler);
  router.post(
    "/admin/appointments/:id/cancel",
    requireAdmin,
    cancelAdminAppointmentHandler,
  );
  router.post(
    "/admin/appointments/:id/reschedule",
    requireAdmin,
    rescheduleAdminAppointmentHandler,
  );
  router.post(
    "/admin/appointments/:id/no-show",
    requireAdmin,
    markAdminNoShowHandler,
  );
  router.get("/admin/metrics", requireAdmin, getAdminMetricsHandler);
  router.get("/admin/payments", requireAdmin, listPaymentsHandler);
  router.get("/admin/payments/:id", requireAdmin, getPaymentHandler);
  router.patch("/admin/payments/:id", requireAdmin, correctPaymentHandler);
  router.post(
    "/admin/payments/:id/refund/retry",
    requireAdmin,
    retryRefundHandler,
  );
  router.get("/admin/staff", requireAdmin, listStaffHandler);
  router.post("/admin/staff", requireAdmin, createStaffHandler);
  router.post(
    "/admin/staff/:id/reset-password",
    requireAdmin,
    resetStaffPasswordHandler,
  );
  router.patch("/admin/staff/:id", requireAdmin, setStaffActiveHandler);
  router.delete("/admin/staff/:id", requireAdmin, deleteStaffHandler);
  return router;
}
