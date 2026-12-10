import express, { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { healthRouter } from "./routes/health.js";
import { metadataRouter } from "./routes/metadata.js";
import { clinicRouter } from "./routes/clinic.js";
import { doctorsRouter } from "./routes/doctors.js";
import { createAuthRouter } from "./routes/auth.js";
import { createAdminRouter } from "./routes/admin.js";
import { createAppointmentsRouter } from "./routes/appointments.js";
import { createEmployeeRouter } from "./routes/employee.js";
import { createClinicalRouter } from "./routes/clinical.js";
import {
  createPaymentsRouter,
  createPaymentsWebhookRouter,
} from "./routes/payments.js";
import { optionalAuth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { logger } from "./utils/logger.js";

export function createApp(): Express {
  const instance = express();

  instance.set("trust proxy", env.TRUST_PROXY);
  instance.use(helmet());
  instance.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  instance.use(cookieParser());
  instance.use((req, res, next) => {
    if (req.originalUrl.startsWith("/api/payments/webhook")) {
      express.raw({ type: "application/json" })(req, res, next);
      return;
    }
    express.json()(req, res, next);
  });
  instance.use(optionalAuth);
  instance.use(logger);

  instance.use("/api", healthRouter);
  instance.use("/api", clinicRouter);
  instance.use("/api", metadataRouter);
  instance.use("/api", doctorsRouter);
  instance.use("/api", createAuthRouter());
  instance.use("/api", createAdminRouter());
  instance.use("/api", createAppointmentsRouter());
  instance.use("/api", createEmployeeRouter());
  instance.use("/api", createClinicalRouter());
  instance.use("/api", createPaymentsWebhookRouter());
  instance.use("/api", createPaymentsRouter());

  instance.use(errorHandler);
  return instance;
}

export const app = createApp();
