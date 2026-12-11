import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/errors.js";
import { ar } from "../content/ar.js";
import { stringField } from "../utils/request.js";
import {
  createStaffUser,
  deleteStaffUser,
  listStaffUsers,
  resetStaffPassword,
  setStaffActive,
} from "../services/adminStaffService.js";

export async function listStaffHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.json(await listStaffUsers());
  } catch (err) {
    next(err);
  }
}

export async function createStaffHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const staff = await createStaffUser({
      name: stringField(body?.name),
      email: stringField(body?.email),
      password: stringField(body?.password),
    });
    res.status(201).json({ staff });
  } catch (err) {
    next(err);
  }
}

export async function resetStaffPasswordHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const staff = await resetStaffPassword(req.params.id, {
      password: stringField(body?.password),
    });
    res.json({ staff });
  } catch (err) {
    next(err);
  }
}

export async function setStaffActiveHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    if (typeof body?.isActive !== "boolean") {
      throw new AppError(400, "VALIDATION_ERROR", ar.validationError, {
        isActive: ar.validationError,
      });
    }
    const actorId = req.authUser?.sub ?? "";
    const staff = await setStaffActive(req.params.id, body.isActive, actorId);
    res.json({ staff });
  } catch (err) {
    next(err);
  }
}

export async function deleteStaffHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const actorId = req.authUser?.sub ?? "";
    const result = await deleteStaffUser(req.params.id, actorId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
