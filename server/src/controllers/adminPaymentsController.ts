import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/errors.js";
import { ar } from "../content/ar.js";
import { stringField } from "../utils/request.js";
import {
  correctPayment,
  getPaymentById,
  listPayments,
  retryOnlineRefund,
} from "../services/paymentsService.js";

export async function listPaymentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const appointmentId = stringField(req.query.appointmentId);
    const status = stringField(req.query.status);
    const method = stringField(req.query.method);
    const payments = await listPayments({
      appointmentId: appointmentId || undefined,
      status: status || undefined,
      method: method || undefined,
    });
    res.json({ payments });
  } catch (err) {
    next(err);
  }
}

export async function getPaymentHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const payment = await getPaymentById(req.params.id);
    res.json({ payment });
  } catch (err) {
    next(err);
  }
}

export async function correctPaymentHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
    }
    const body = req.body as Record<string, unknown> | undefined;
    const amount = body?.amount;
    if (typeof amount !== "number") {
      throw new AppError(400, "VALIDATION_ERROR", ar.validationError, {
        amount: ar.invalidPaymentAmount,
      });
    }
    const reason = typeof body?.reason === "string" ? body.reason : undefined;
    const payment = await correctPayment(req.params.id, {
      amount,
      reason,
      correctedBy: req.authUser.sub,
    });
    res.json({ payment });
  } catch (err) {
    next(err);
  }
}

export async function retryRefundHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const payment = await retryOnlineRefund(req.params.id);
    res.json({ payment });
  } catch (err) {
    next(err);
  }
}
