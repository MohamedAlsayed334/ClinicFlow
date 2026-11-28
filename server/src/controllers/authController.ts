import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import {
  getUserById,
  loginUser,
  registerPatient,
} from "../services/authService.js";
import {
  AUTH_COOKIE_NAME,
  authCookieOptions,
  clearAuthCookieOptions,
} from "../utils/cookie.js";
import { AppError } from "../utils/errors.js";
import { signAuthToken } from "../utils/token.js";
import { stringField } from "../utils/request.js";

function readCredentials(req: Request): { email: string; password: string } {
  const body = req.body as Record<string, unknown> | undefined;
  return {
    email: stringField(body?.email),
    password: stringField(body?.password),
  };
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const user = await registerPatient({
      name: stringField(body?.name),
      role: typeof body?.role === "string" ? body.role : undefined,
      ...readCredentials(req),
    });
    res.cookie(AUTH_COOKIE_NAME, signAuthToken(user), authCookieOptions());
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
    const user = await loginUser(readCredentials(req));
    res.cookie(AUTH_COOKIE_NAME, signAuthToken(user), authCookieOptions());
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export function logoutHandler(_req: Request, res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
  res.json({ ok: true });
}

export async function meHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
    }
    const user = await getUserById(req.authUser.sub);
    if (!user) {
      throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
}
