import { apiRequest } from "./client";
import type { AuthResponse, LoginInput, RegisterInput } from "./types";

export async function registerUser(
  input: RegisterInput,
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/register", {
    method: "POST",
    body: input,
  });
}

export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: input,
  });
}

export async function logoutUser(): Promise<void> {
  await apiRequest<undefined>("/auth/logout", {
    method: "POST",
  });
}

export async function getCurrentUser(): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/me");
}
