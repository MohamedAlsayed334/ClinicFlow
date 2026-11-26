import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
  loginUser,
  registerUser,
} from "../services/authService.js";
import {
  createUnauthenticatedError,
  createValidationError,
} from "../utils/errors.js";
import {
  isValidEmail,
  isValidName,
  isValidPassword,
} from "../utils/validation.js";

function parseRegisterBody(body: unknown): {
  name: string;
  email: string;
  password: string;
} {
  const payload =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const fields: Record<string, string> = {};

  const name = typeof payload.name === "string" ? payload.name : "";
  if (!isValidName(name)) {
    fields.name = ar.invalidName;
  }

  const email = typeof payload.email === "string" ? payload.email : "";
  if (!isValidEmail(email)) {
    fields.email = ar.invalidEmail;
  }

  const password = typeof payload.password === "string" ? payload.password : "";
  if (!isValidPassword(password)) {
    fields.password = ar.invalidPassword;
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  return { name, email, password };
}

function parseLoginBody(body: unknown): { email: string; password: string } {
  const payload =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const fields: Record<string, string> = {};

  const email = typeof payload.email === "string" ? payload.email : "";
  if (!isValidEmail(email)) {
    fields.email = ar.invalidEmail;
  }

  const password = typeof payload.password === "string" ? payload.password : "";
  if (password.length === 0) {
    fields.password = ar.invalidPassword;
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  return { email, password };
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = parseRegisterBody(req.body);
    const { user, token } = await registerUser(input);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = parseLoginBody(req.body);
    const { user, token } = await loginUser(input);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

export function logoutHandler(_req: Request, res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
  res.status(204).send();
}

export function meHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    next(createUnauthenticatedError());
    return;
  }
  res.status(200).json({ user: req.authUser });
}
