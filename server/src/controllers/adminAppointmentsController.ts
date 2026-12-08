import { NextFunction, Request, Response } from "express";
import {
  cancelAdminAppointment,
  listAdminAppointments,
  markAdminAppointmentNoShow,
  rescheduleAdminAppointment,
} from "../services/adminAppointmentsService.js";
import { stringField } from "../utils/request.js";

export async function listAdminAppointmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listAdminAppointments({
      doctorId: stringField(req.query.doctorId) || undefined,
      status: stringField(req.query.status) || undefined,
      paymentStatus: stringField(req.query.paymentStatus) || undefined,
      paymentMethod: stringField(req.query.paymentMethod) || undefined,
      from: stringField(req.query.from) || undefined,
      to: stringField(req.query.to) || undefined,
      q: stringField(req.query.q) || undefined,
      page: stringField(req.query.page) || undefined,
      pageSize: stringField(req.query.pageSize) || undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function cancelAdminAppointmentHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const appointment = await cancelAdminAppointment(req.params.id);
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function rescheduleAdminAppointmentHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const appointment = await rescheduleAdminAppointment(
      req.params.id,
      stringField(body?.startsAt),
    );
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}

export async function markAdminNoShowHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const appointment = await markAdminAppointmentNoShow(req.params.id);
    res.json({ appointment });
  } catch (err) {
    next(err);
  }
}
