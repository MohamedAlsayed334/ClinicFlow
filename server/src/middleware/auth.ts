import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import { UserRole } from "../models/User.js";
import { AppError } from "../utils/errors.js";
import { AUTH_COOKIE_NAME } from "../utils/cookie.js";
import { AuthTokenPayload, verifyAuthToken } from "../utils/token.js";

declare module "express-serve-static-core" {
  interface Request {
    authUser?: AuthTokenPayload;
  }
}

export function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof token === "string") {
    req.authUser = verifyAuthToken(token) ?? undefined;
  }
  next();
}

function requireRole(
  allowedRoles: readonly UserRole[],
): (req: Request, _res: Response, next: NextFunction) => void {
  return (req, _res, next) => {
    if (!req.authUser) {
      next(new AppError(401, "UNAUTHENTICATED", ar.unauthenticated));
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      next(new AppError(403, "FORBIDDEN", ar.forbidden));
      return;
    }
    next();
  };
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    next(new AppError(401, "UNAUTHENTICATED", ar.unauthenticated));
    return;
  }
  next();
}

export const requirePatient = requireRole(["patient"]);
export const requireDoctor = requireRole(["doctor"]);
export const requireEmployee = requireRole(["employee", "admin"]);
export const requireAdmin = requireRole(["admin"]);
