import { NextFunction, Request, Response } from "express";
import {
  createAdminDoctor,
  deleteAdminDoctor,
  listAdminDoctors,
  permanentlyDeleteAdminDoctor,
  replaceAdminDoctorSchedule,
  replaceAdminDoctorTimeOff,
  updateAdminDoctor,
} from "../services/adminDoctorsService.js";

export async function listAdminDoctorsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listAdminDoctors();
    res.json(result);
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
    const body = req.body as Record<string, unknown> | undefined;
    const doctor = await createAdminDoctor(body);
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
    const body = req.body as Record<string, unknown> | undefined;
    const doctor = await updateAdminDoctor(req.params.id, body);
    res.json({ doctor });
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
    const body = req.body as Record<string, unknown> | undefined;
    const doctor = await replaceAdminDoctorSchedule(
      req.params.id,
      body?.weeklySchedule,
    );
    res.json({ doctor });
  } catch (err) {
    next(err);
  }
}

export async function replaceAdminDoctorTimeOffHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const doctor = await replaceAdminDoctorTimeOff(
      req.params.id,
      body?.timeOff,
    );
    res.json({ doctor });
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
    const doctor = await deleteAdminDoctor(req.params.id);
    res.json({ doctor });
  } catch (err) {
    next(err);
  }
}

export async function permanentlyDeleteAdminDoctorHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await permanentlyDeleteAdminDoctor(req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
