import { NextFunction, Request, Response } from "express";
import {
  AUTH_COOKIE_NAME,
  getAuthenticatedUserById,
  verifyAuthToken,
} from "../services/authService.js";
import { AuthenticatedUser } from "../types/auth.js";
import {
  createForbiddenError,
  createUnauthenticatedError,
} from "../utils/errors.js";

async function resolveAuthUser(
  req: Request,
): Promise<AuthenticatedUser | null> {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const rawToken = cookies?.[AUTH_COOKIE_NAME];
  if (typeof rawToken !== "string" || rawToken.length === 0) {
    return null;
  }

  const payload = verifyAuthToken(rawToken);
  if (!payload) {
    return null;
  }

  return getAuthenticatedUserById(payload.sub, payload.role);
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await resolveAuthUser(req);
    if (user) {
      req.authUser = user;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await resolveAuthUser(req);
    if (!user) {
      throw createUnauthenticatedError();
    }
    req.authUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    next(createUnauthenticatedError());
    return;
  }
  if (req.authUser.role !== "admin") {
    next(createForbiddenError());
    return;
  }
  next();
}
