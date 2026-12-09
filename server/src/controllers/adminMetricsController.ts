import { NextFunction, Request, Response } from "express";
import { getAdminMetrics } from "../services/adminMetricsService.js";

export async function getAdminMetricsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const metrics = await getAdminMetrics();
    res.json({ metrics });
  } catch (err) {
    next(err);
  }
}
