import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import { AppError } from "../utils/errors.js";
import { stringField } from "../utils/request.js";
import {
  bookAppointmentForPatient,
  checkInAppointment,
  DeskCredentials,
  listEmployeeAppointments,
  recordCashPayment,
} from "../services/employeeService.js";
import {
  markNoShowByCredentials,
  rescheduleAppointmentByCredentials,
} from "../services/appointmentsService.js";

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

export async function bookForPatientHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
    }
    const body = req.body as Record<string, unknown> | undefined;
    const appointment = await bookAppointmentForPatient({
      doctorId: stringField(body?.doctorId),
      startsAt: stringField(body?.startsAt),
      patientName: stringField(body?.patientName),
      patientPhone: stringField(body?.patientPhone),
      paymentMethod: stringField(body?.paymentMethod) || "cash",
      employeeId: req.authUser.sub,
    });
    res.status(201).json({ appointment });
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

export async function rescheduleDeskAppointmentHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const creds = deskCredentials(req);
    const body = req.body as Record<string, unknown> | undefined;
    const appointment = await rescheduleAppointmentByCredentials(
      { code: creds.code, phone: creds.phone },
      { startsAt: stringField(body?.startsAt) },
    );
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function markNoShowHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const creds = deskCredentials(req);
    const appointment = await markNoShowByCredentials({
      code: creds.code,
      phone: creds.phone,
    });
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}
