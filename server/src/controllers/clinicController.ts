import { NextFunction, Request, Response } from "express";
import { clinic } from "../content/clinic.js";

export function getClinicInfoHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    res.json({ clinic });
  } catch (err) {
    next(err);
  }
}
