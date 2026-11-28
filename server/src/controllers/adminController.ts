import { NextFunction, Request, Response } from "express";
import { createDoctorAccount } from "../services/doctorAccountService.js";
import { stringField } from "../utils/request.js";

export async function createDoctorAccountHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const user = await createDoctorAccount(req.params.id, {
      email: stringField(body?.email),
      password: stringField(body?.password),
    });
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}
