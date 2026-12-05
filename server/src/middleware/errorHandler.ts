import { Request, Response, NextFunction } from "express";
import { ar } from "../content/ar.js";
import { createNotFoundError } from "../utils/errors.js";

interface AppError extends Error {
  statusCode?: number;
  code?: string;
  fields?: Record<string, string>;
}

function isMalformedJsonError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { type?: unknown }).type === "entity.parse.failed"
  );
}

export function notFoundHandler(
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(createNotFoundError());
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (isMalformedJsonError(err)) {
    res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: ar.validationError },
    });
    return;
  }

  const isKnownError = typeof err.code === "string";
  const statusCode =
    isKnownError && typeof err.statusCode === "number" ? err.statusCode : 500;
  const code = isKnownError ? String(err.code) : "INTERNAL_ERROR";
  const message = isKnownError ? err.message : ar.internalError;

  const body: {
    error: { code: string; message: string; fields?: Record<string, string> };
  } = {
    error: { code, message },
  };

  if (isKnownError && err.fields) {
    body.error.fields = err.fields;
  }

  res.status(statusCode).json(body);
}
