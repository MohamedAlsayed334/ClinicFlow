import { CookieOptions } from "express";
import { env } from "../config/env.js";

export const AUTH_COOKIE_NAME = "token";

export function authCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function clearAuthCookieOptions(): CookieOptions {
  const { httpOnly, sameSite, secure, path } = authCookieOptions();
  return { httpOnly, sameSite, secure, path };
}
