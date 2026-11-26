import { NextFunction, Request, Response } from "express";
import { DateTime } from "luxon";
import { ar } from "../content/ar.js";
import {
  cancelGuestAppointment,
  cancelUserAppointment,
  createAppointment,
  listUserAppointments,
  lookupAppointment,
} from "../services/appointmentsService.js";
import {
  createUnauthenticatedError,
  createValidationError,
} from "../utils/errors.js";
import {
  isValidName,
  isValidObjectId,
  isValidPhone,
} from "../utils/validation.js";

function parseCreateAppointmentBody(body: unknown): {
  doctorId: string;
  startsAt: Date;
  patientName: string;
  patientPhone: string;
} {
  const payload =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const fields: Record<string, string> = {};

  const doctorId =
    typeof payload.doctorId === "string" ? payload.doctorId.trim() : "";
  if (!isValidObjectId(doctorId)) {
    fields.doctorId = ar.invalidDoctorId;
  }

  const rawStartsAt =
    typeof payload.startsAt === "string" ? payload.startsAt.trim() : "";
  const parsedDate =
    rawStartsAt.includes("T") && rawStartsAt.length > 0
      ? DateTime.fromISO(rawStartsAt, { zone: "utc" })
      : DateTime.invalid("missing time");
  if (!parsedDate.isValid) {
    fields.startsAt = ar.invalidStartsAt;
  }

  const patientName =
    typeof payload.patientName === "string" ? payload.patientName : "";
  if (!isValidName(patientName)) {
    fields.patientName = ar.invalidName;
  }

  const patientPhone =
    typeof payload.patientPhone === "string" ? payload.patientPhone : "";
  if (!isValidPhone(patientPhone)) {
    fields.patientPhone = ar.invalidPhone;
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  return {
    doctorId,
    startsAt: parsedDate.toJSDate(),
    patientName,
    patientPhone,
  };
}

function parseCodeAndPhone(
  rawCode: unknown,
  rawPhone: unknown,
): { code: string; phone: string } {
  const fields: Record<string, string> = {};

  const code = typeof rawCode === "string" ? rawCode.trim() : "";
  if (code.length === 0) {
    fields.code = ar.invalidCode;
  }

  const phone = typeof rawPhone === "string" ? rawPhone : "";
  if (!isValidPhone(phone)) {
    fields.phone = ar.invalidPhone;
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  return { code, phone };
}

export async function createAppointmentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = parseCreateAppointmentBody(req.body);
    const appointment = await createAppointment({
      ...input,
      userId: req.authUser?.id,
    });
    res.status(201).json({ appointment });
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
    const { code, phone } = parseCodeAndPhone(req.query.code, req.query.phone);
    const appointment = await lookupAppointment(code, phone);
    res.status(200).json({ appointment });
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
    const payload =
      typeof req.body === "object" && req.body !== null
        ? (req.body as Record<string, unknown>)
        : {};
    const { code, phone } = parseCodeAndPhone(payload.code, payload.phone);
    const appointment = await cancelGuestAppointment(code, phone);
    res.status(200).json({ appointment });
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
      throw createUnauthenticatedError();
    }
    const result = await listUserAppointments(req.authUser.id);
    res.status(200).json(result);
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
      throw createUnauthenticatedError();
    }
    const code = req.params.code.trim();
    if (code.length === 0) {
      throw createValidationError({ code: ar.invalidCode });
    }
    const appointment = await cancelUserAppointment(code, req.authUser.id);
    res.status(200).json({ appointment });
  } catch (err) {
    next(err);
  }
}
