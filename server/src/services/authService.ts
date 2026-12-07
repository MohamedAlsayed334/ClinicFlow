import bcrypt from "bcrypt";
import { CookieOptions } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ar } from "../content/ar.js";
import { User, UserRole } from "../models/User.js";
import { AuthenticatedUser } from "../types/auth.js";
import {
  createConflictError,
  createInvalidCredentialsError,
} from "../utils/errors.js";
import {
  isValidObjectId,
  normalizeEmail,
  normalizeName,
} from "../utils/validation.js";

const BCRYPT_COST = 10;
const DUMMY_PASSWORD_HASH =
  "$2b$10$7u7bWg0tH5NS5OFOGY.1bOnLPIRL9Cp8SYlqY934Sfa.nzXKgQaP.";
const JWT_EXPIRES_IN = "7d";
const AUTH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const AUTH_COOKIE_NAME = "token";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: AuthenticatedUser;
  token: string;
}

interface TokenPayload {
  sub: string;
  role: UserRole;
}

function isMongoDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

function isValidRole(value: unknown): value is UserRole {
  return value === "patient" || value === "admin";
}

export function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
    path: "/",
  };
}

export function getClearAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
  };
}

export function signAuthToken(user: AuthenticatedUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded !== "object" || decoded === null) {
      return null;
    }
    const sub = decoded.sub;
    const role = (decoded as { role?: unknown }).role;
    if (
      typeof sub !== "string" ||
      !isValidObjectId(sub) ||
      !isValidRole(role)
    ) {
      return null;
    }
    return { sub, role };
  } catch {
    return null;
  }
}

export async function getAuthenticatedUserById(
  userId: string,
  tokenRole: UserRole,
): Promise<AuthenticatedUser | null> {
  if (!isValidObjectId(userId)) {
    return null;
  }
  const user = await User.findById(userId).select("name email role").lean();
  if (!user || user.role !== tokenRole) {
    return null;
  }
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const name = normalizeName(input.name);
  const email = normalizeEmail(input.email);

  const existing = await User.findOne({ email }).select("_id").lean();
  if (existing) {
    throw createConflictError("EMAIL_TAKEN", ar.emailTaken);
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    const created = await User.create({
      name,
      email,
      passwordHash,
      role: "patient",
    });

    const user: AuthenticatedUser = {
      id: String(created._id),
      name: created.name,
      email: created.email,
      role: created.role,
    };
    const token = signAuthToken(user);
    return { user, token };
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      throw createConflictError("EMAIL_TAKEN", ar.emailTaken);
    }
    throw err;
  }
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const email = normalizeEmail(input.email);
  const userDoc = await User.findOne({ email })
    .select("name email passwordHash role")
    .lean();

  if (!userDoc) {
    await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH);
    throw createInvalidCredentialsError();
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    userDoc.passwordHash,
  );
  if (!passwordMatches) {
    throw createInvalidCredentialsError();
  }

  const user: AuthenticatedUser = {
    id: String(userDoc._id),
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
  };
  const token = signAuthToken(user);
  return { user, token };
}
