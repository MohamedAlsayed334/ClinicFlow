import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import { AppError } from "../utils/errors.js";
import { stringField } from "../utils/request.js";
import {
  checkInAppointment,
  DeskCredentials,
  listEmployeeAppointments,
  recordCashPayment,
} from "../services/employeeService.js";

function deskCredentials(req: Request<{ code: string }>): DeskCredentials {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
  }
  const body = req.body as Record<string, unknown> | undefined;
  return {
    code: req.params.code ?? stringField(body?.code),
    phone: stringField(body?.phone),
    employeeId: req.authUser.sub,
  };
}

export async function listEmployeeAppointmentsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.json(await listEmployeeAppointments());
  } catch (err) {
    next(err);
  }
}

export async function checkInAppointmentHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const appointment = await checkInAppointment(deskCredentials(req));
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function recordCashPaymentHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.json(await recordCashPayment(deskCredentials(req)));
  } catch (err) {
    next(err);
  }
}
