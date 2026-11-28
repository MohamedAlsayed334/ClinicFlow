import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env.js";
import { UserRole } from "../models/User.js";

const ROLES: readonly UserRole[] = ["patient", "doctor", "employee", "admin"];

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
}

export function signAuthToken(user: { id: string; role: UserRole }): string {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: "7d",
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded: string | JwtPayload = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === "string") {
      return null;
    }
    if (typeof decoded.sub !== "string" || typeof decoded.role !== "string") {
      return null;
    }
    if (!ROLES.includes(decoded.role as UserRole)) {
      return null;
    }
    return { sub: decoded.sub, role: decoded.role as UserRole };
  } catch {
    return null;
  }
}
