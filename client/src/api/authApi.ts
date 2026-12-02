import { apiFetch } from "./client";
import type {
  AuthResponse,
  AuthUser,
  LoginPayload,
  RegisterPatientPayload,
  UserRole,
} from "./types";

const ROLE_REDIRECT_MAP: Record<UserRole, string> = {
  patient: "/my-appointments",
  doctor: "/doctor/appointments",
  employee: "/employee/appointments",
  admin: "/admin/doctors",
};

const AUTH_PATHS = new Set(["/login", "/register"]);
const REDIRECT_BASE_URL = "https://clinicflow.invalid";

export function getRoleRedirectPath(role: UserRole): string {
  return ROLE_REDIRECT_MAP[role];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizePathname(pathname: string): string | null {
  if (!pathname.startsWith("/") || pathname.startsWith("//")) {
    return null;
  }
  if (pathname.includes("\\")) {
    return null;
  }
  try {
    const url = new URL(pathname, REDIRECT_BASE_URL);
    if (url.origin !== REDIRECT_BASE_URL) {
      return null;
    }
    return url.pathname;
  } catch {
    return null;
  }
}

function isSafePathname(pathname: string): boolean {
  const normalizedPathname = normalizePathname(pathname);
  if (normalizedPathname === null) {
    return false;
  }
  const withoutTrailingSlash = normalizedPathname.replace(/\/+$/, "") || "/";
  return !AUTH_PATHS.has(withoutTrailingSlash);
}

function toRedirectPath(
  pathname: string,
  search: string,
  hash: string,
): string | null {
  if (!isSafePathname(pathname)) {
    return null;
  }
  if (search && !search.startsWith("?")) {
    return null;
  }
  if (hash && !hash.startsWith("#")) {
    return null;
  }
  const normalizedPathname = normalizePathname(pathname);
  if (normalizedPathname === null) {
    return null;
  }
  return `${normalizedPathname}${search}${hash}`;
}

function getRedirectPathFromString(value: string): string | null {
  if (!value.startsWith("/") || value.startsWith("//")) {
    return null;
  }
  try {
    const url = new URL(value, REDIRECT_BASE_URL);
    if (url.origin !== REDIRECT_BASE_URL) {
      return null;
    }
    return toRedirectPath(url.pathname, url.search, url.hash);
  } catch {
    return null;
  }
}

function getRedirectPathFromLocation(
  value: Record<string, unknown>,
): string | null {
  const pathname = value.pathname;
  const search = value.search;
  const hash = value.hash;
  if (typeof pathname !== "string") {
    return null;
  }
  if (search !== undefined && typeof search !== "string") {
    return null;
  }
  if (hash !== undefined && typeof hash !== "string") {
    return null;
  }
  return toRedirectPath(pathname, search ?? "", hash ?? "");
}

function normalizeFrom(from: unknown): string | null {
  if (typeof from === "string") {
    return getRedirectPathFromString(from);
  }
  if (isRecord(from)) {
    return getRedirectPathFromLocation(from);
  }
  return null;
}

export function getPostAuthRedirectPath(
  role: UserRole,
  from?: unknown,
): string {
  if (role !== "patient") {
    return getRoleRedirectPath(role);
  }
  return normalizeFrom(from) ?? getRoleRedirectPath("patient");
}

export async function registerPatient(
  payload: RegisterPatientPayload,
): Promise<AuthUser> {
  const response = await apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return response.user;
}

export async function loginUser(payload: LoginPayload): Promise<AuthUser> {
  const response = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return response.user;
}

export async function logoutUser(): Promise<void> {
  await apiFetch<{ ok: boolean }>("/auth/logout", {
    method: "POST",
  });
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const response = await apiFetch<Partial<AuthResponse>>("/auth/me");
  return response.user ?? null;
}
