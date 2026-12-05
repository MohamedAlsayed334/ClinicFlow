import { NextFunction, Request, Response } from "express";
import {
  createAdminDoctor,
  listAdminDoctors,
  replaceAdminDoctorSchedule,
  softDeleteAdminDoctor,
  updateAdminDoctor,
} from "../services/adminDoctorsService.js";
import {
  parseCreateDoctorBody,
  parseScheduleBody,
  parseUpdateDoctorBody,
} from "../utils/doctorInput.js";
import { readPaginationParams } from "../utils/adminQuery.js";
import { createValidationError } from "../utils/errors.js";

export async function listAdminDoctorsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const fields: Record<string, string> = {};
    const { page, pageSize } = readPaginationParams(
      req.query as Record<string, unknown>,
      fields,
    );
    if (Object.keys(fields).length > 0) {
      throw createValidationError(fields);
    }
    const result = await listAdminDoctors({ page, pageSize });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createAdminDoctorHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = parseCreateDoctorBody(req.body);
    const doctor = await createAdminDoctor(input);
    res.status(201).json({ doctor });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminDoctorHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = parseUpdateDoctorBody(req.body);
    const doctor = await updateAdminDoctor(req.params.id, input);
    res.status(200).json({ doctor });
  } catch (err) {
    next(err);
  }
}

export async function replaceAdminDoctorScheduleHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const weeklySchedule = parseScheduleBody(req.body);
    const doctor = await replaceAdminDoctorSchedule(
      req.params.id,
      weeklySchedule,
    );
    res.status(200).json({ doctor });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminDoctorHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const doctor = await softDeleteAdminDoctor(req.params.id);
    res.status(200).json({ doctor });
  } catch (err) {
    next(err);
  }
}
