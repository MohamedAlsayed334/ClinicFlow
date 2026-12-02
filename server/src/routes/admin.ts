import { Router } from "express";
import { createDoctorAccountHandler } from "../controllers/adminController.js";
import {
  correctPaymentHandler,
  getPaymentHandler,
  listPaymentsHandler,
  retryRefundHandler,
} from "../controllers/adminPaymentsController.js";
import { requireAdmin } from "../middleware/auth.js";

export function createAdminRouter(): Router {
  const router = Router();
  router.post(
    "/admin/doctors/:id/account",
    requireAdmin,
    createDoctorAccountHandler,
  );
  router.get("/admin/payments", requireAdmin, listPaymentsHandler);
  router.get("/admin/payments/:id", requireAdmin, getPaymentHandler);
  router.patch("/admin/payments/:id", requireAdmin, correctPaymentHandler);
  router.post(
    "/admin/payments/:id/refund/retry",
    requireAdmin,
    retryRefundHandler,
  );
  return router;
}
