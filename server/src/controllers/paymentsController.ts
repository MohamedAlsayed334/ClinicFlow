import { NextFunction, Request, Response } from "express";
import { stringField } from "../utils/request.js";
import {
  createCheckoutSession,
  processStripeWebhook,
} from "../services/paymentsService.js";

export async function createCheckoutHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const result = await createCheckoutSession({
      appointmentId: stringField(body?.appointmentId),
      code: typeof body?.code === "string" ? body.code : undefined,
      authUser: req.authUser,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function stripeWebhookHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const signature = req.header("stripe-signature");
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === "string" ? req.body : "");
    const result = await processStripeWebhook(rawBody, signature);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
