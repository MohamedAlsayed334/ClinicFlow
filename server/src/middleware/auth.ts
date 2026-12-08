import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ar } from "../content/ar.js";
import { User, UserRole } from "../models/User.js";
import { AppError } from "../utils/errors.js";
import { AUTH_COOKIE_NAME } from "../utils/cookie.js";
import { AuthTokenPayload, verifyAuthToken } from "../utils/token.js";

async function resolveAuthUser(
  payload: AuthTokenPayload,
): Promise<AuthTokenPayload | null> {
  if (mongoose.connection.readyState !== 1) {
    return payload;
  }
  const user = await User.findById(payload.sub).select({
    role: 1,
    isActive: 1,
  });
  if (!user || user.isActive === false) {
    return null;
  }
  return { sub: String(user._id), role: user.role };
}
declare module "express-serve-static-core" {
  interface Request {
    authUser?: AuthTokenPayload;
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (typeof token !== "string") {
      next();
      return;
    }
    const payload = verifyAuthToken(token);
    if (!payload) {
      next();
      return;
    }
    req.authUser = (await resolveAuthUser(payload)) ?? undefined;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(
  allowedRoles: readonly UserRole[],
): (req: Request, _res: Response, next: NextFunction) => Promise<void> {
  return async (req, _res, next) => {
    try {
      const token = req.cookies?.[AUTH_COOKIE_NAME];
      const payload = typeof token === "string" ? verifyAuthToken(token) : null;
      if (!payload) {
        next(new AppError(401, "UNAUTHENTICATED", ar.unauthenticated));
        return;
      }
      const resolved = await resolveAuthUser(payload);
      if (!resolved) {
        next(new AppError(401, "UNAUTHENTICATED", ar.unauthenticated));
        return;
      }
      req.authUser = resolved;
      if (!allowedRoles.includes(resolved.role)) {
        next(new AppError(403, "FORBIDDEN", ar.forbidden));
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    const payload = typeof token === "string" ? verifyAuthToken(token) : null;
    if (!payload) {
      next(new AppError(401, "UNAUTHENTICATED", ar.unauthenticated));
      return;
    }
    const resolved = await resolveAuthUser(payload);
    if (!resolved) {
      next(new AppError(401, "UNAUTHENTICATED", ar.unauthenticated));
      return;
    }
    req.authUser = resolved;
    next();
  } catch (err) {
    next(err);
  }
}

export const requirePatient = requireRole(["patient"]);
export const requireDoctor = requireRole(["doctor"]);
export const requireEmployee = requireRole(["employee", "admin"]);
export const requireAdmin = requireRole(["admin"]);
