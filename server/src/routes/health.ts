import { Router } from "express";
import mongoose from "mongoose";
import { ar } from "../content/ar.js";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({ status: "error", message: ar.serverUnavailable });
    return;
  }

  res.json({ status: "ok", message: ar.serverHealthy });
});
