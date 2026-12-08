import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import { AppError } from "../utils/errors.js";
import {
  bookAppointment,
  cancelGuestAppointment,
  cancelMyAppointment,
  listMyAppointments,
  lookupAppointment,
  rescheduleGuestAppointment,
} from "../services/appointmentsService.js";
import { stringField } from "../utils/request.js";

export async function bookAppointmentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (req.authUser && req.authUser.role !== "patient") {
      throw new AppError(403, "FORBIDDEN", ar.forbidden);
    }
    const body = req.body as Record<string, unknown> | undefined;
    const result = await bookAppointment({
      doctorId: stringField(body?.doctorId),
      startsAt: stringField(body?.startsAt),
      patientName: stringField(body?.patientName),
      patientPhone: stringField(body?.patientPhone),
      paymentMethod: stringField(body?.paymentMethod),
      userId: req.authUser?.role === "patient" ? req.authUser.sub : undefined,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function lookupAppointmentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const appointment = await lookupAppointment({
      code: stringField(req.query.code),
      phone: stringField(req.query.phone),
    });
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function cancelGuestAppointmentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const appointment = await cancelGuestAppointment({
      code: stringField(body?.code),
      phone: stringField(body?.phone),
    });
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function rescheduleGuestAppointmentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const appointment = await rescheduleGuestAppointment(
      {
        code: stringField(body?.code),
        phone: stringField(body?.phone),
      },
      { startsAt: stringField(body?.startsAt) },
    );
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function cancelMyAppointmentHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
    }
    const appointment = await cancelMyAppointment(
      req.params.code,
      req.authUser.sub,
    );
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function listMyAppointmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
    }
    res.json(await listMyAppointments(req.authUser.sub));
  } catch (err) {
    next(err);
  }
}
