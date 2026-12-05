import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import { AppointmentStatus } from "../models/Appointment.js";
import {
  AdminAppointmentFilters,
  cancelAdminAppointment,
  listAdminAppointments,
} from "../services/adminAppointmentsService.js";
import {
  isValidCairoDate,
  parseSingleQueryString,
  readPaginationParams,
} from "../utils/adminQuery.js";
import { createValidationError } from "../utils/errors.js";
import { isValidObjectId } from "../utils/validation.js";

function parseStatusFilter(
  rawStatus: unknown,
  fields: Record<string, string>,
): AppointmentStatus | undefined {
  if (rawStatus === undefined) {
    return undefined;
  }
  const status = parseSingleQueryString(rawStatus);
  if (status !== "confirmed" && status !== "cancelled") {
    fields.status = ar.invalidAppointmentStatus;
    return undefined;
  }
  return status;
}

function parseDoctorIdFilter(
  rawDoctorId: unknown,
  fields: Record<string, string>,
): string | undefined {
  if (rawDoctorId === undefined) {
    return undefined;
  }
  const doctorId = parseSingleQueryString(rawDoctorId);
  if (!doctorId || !isValidObjectId(doctorId)) {
    fields.doctorId = ar.invalidDoctorId;
    return undefined;
  }
  return doctorId;
}

function parseDateFilter(
  rawDate: unknown,
  fields: Record<string, string>,
): string | undefined {
  if (rawDate === undefined) {
    return undefined;
  }
  const date = parseSingleQueryString(rawDate);
  if (!date || !isValidCairoDate(date)) {
    fields.date = ar.invalidDate;
    return undefined;
  }
  return date;
}

function parseAdminAppointmentFilters(
  query: Record<string, unknown>,
): AdminAppointmentFilters {
  const fields: Record<string, string> = {};
  const { page, pageSize } = readPaginationParams(query, fields);
  const status = parseStatusFilter(query.status, fields);
  const doctorId = parseDoctorIdFilter(query.doctorId, fields);
  const date = parseDateFilter(query.date, fields);

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  return { status, doctorId, date, page, pageSize };
}

export async function listAdminAppointmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = parseAdminAppointmentFilters(
      req.query as Record<string, unknown>,
    );
    const result = await listAdminAppointments(filters);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function cancelAdminAppointmentHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const code = req.params.code.trim();
    if (code.length === 0) {
      throw createValidationError({ code: ar.invalidCode });
    }
    const appointment = await cancelAdminAppointment(code);
    res.status(200).json({ appointment });
  } catch (err) {
    next(err);
  }
}
