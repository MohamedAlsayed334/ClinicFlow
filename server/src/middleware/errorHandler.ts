import mongoose from "mongoose";
import { Request, Response, NextFunction } from "express";
import { ar } from "../content/ar.js";
import { AppError, createValidationError } from "../utils/errors.js";

const ARABIC_TEXT = /[\u0600-\u06FF]/;

function normalizeError(err: AppError): AppError {
  if (!(err instanceof mongoose.Error.ValidationError)) {
    return err;
  }

  const fields: Record<string, string> = {};
  for (const [field, failure] of Object.entries(err.errors)) {
    fields[field] = ARABIC_TEXT.test(failure.message)
      ? failure.message
      : ar.validationError;
  }
  return createValidationError(fields);
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const normalized = normalizeError(err);
  const statusCode = normalized.statusCode || 500;
  const code = normalized.code || "INTERNAL_ERROR";
  const message = normalized.message || ar.unexpectedError;

  const body: {
    error: { code: string; message: string; fields?: Record<string, string> };
  } = {
    error: { code, message },
  };

  if (normalized.fields) {
    body.error.fields = normalized.fields;
  }

  res.status(statusCode).json(body);
}
