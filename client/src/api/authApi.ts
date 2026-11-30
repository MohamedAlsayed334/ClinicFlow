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

export function getRoleRedirectPath(role: UserRole): string {
  return ROLE_REDIRECT_MAP[role];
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
