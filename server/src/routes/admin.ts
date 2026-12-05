import { Router } from "express";
import {
  cancelAdminAppointmentHandler,
  listAdminAppointmentsHandler,
} from "../controllers/adminAppointmentsController.js";
import {
  createAdminDoctorHandler,
  deleteAdminDoctorHandler,
  listAdminDoctorsHandler,
  replaceAdminDoctorScheduleHandler,
  updateAdminDoctorHandler,
} from "../controllers/adminDoctorsController.js";
import { requireAdmin, requireAuth } from "../middleware/authMiddleware.js";

export const adminRouter = Router();

adminRouter.use("/admin", requireAuth, requireAdmin);

adminRouter.get("/admin/doctors", listAdminDoctorsHandler);
adminRouter.post("/admin/doctors", createAdminDoctorHandler);
adminRouter.put(
  "/admin/doctors/:id/schedule",
  replaceAdminDoctorScheduleHandler,
);
adminRouter.put("/admin/doctors/:id", updateAdminDoctorHandler);
adminRouter.delete("/admin/doctors/:id", deleteAdminDoctorHandler);
adminRouter.get("/admin/appointments", listAdminAppointmentsHandler);
adminRouter.post(
  "/admin/appointments/:code/cancel",
  cancelAdminAppointmentHandler,
);
