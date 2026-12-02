import { Router } from "express";
import {
  createCheckoutHandler,
  stripeWebhookHandler,
} from "../controllers/paymentsController.js";

export function createPaymentsRouter(): Router {
  const router = Router();
  router.post("/payments/checkout", createCheckoutHandler);
  return router;
}

export function createPaymentsWebhookRouter(): Router {
  const router = Router();
  router.post("/payments/webhook", stripeWebhookHandler);
  return router;
}
