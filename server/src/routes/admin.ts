import { Router } from "express";
import { createDoctorAccountHandler } from "../controllers/adminController.js";
import { requireAdmin } from "../middleware/auth.js";

export function createAdminRouter(): Router {
  const router = Router();
  router.post(
    "/admin/doctors/:id/account",
    requireAdmin,
    createDoctorAccountHandler,
  );
  return router;
}
