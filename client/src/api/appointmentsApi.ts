import { apiRequest, buildQueryString } from "./client";
import type {
  AppointmentResponse,
  CreateAppointmentInput,
  GuestAppointmentActionInput,
  UserAppointmentsResponse,
} from "./types";

export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<AppointmentResponse> {
  return apiRequest<AppointmentResponse>("/appointments", {
    method: "POST",
    body: input,
  });
}

export async function lookupAppointment(
  input: GuestAppointmentActionInput,
): Promise<AppointmentResponse> {
  const query = buildQueryString({
    code: input.code,
    phone: input.phone,
  });
  return apiRequest<AppointmentResponse>(`/appointments/lookup${query}`);
}

export async function cancelGuestAppointment(
  input: GuestAppointmentActionInput,
): Promise<AppointmentResponse> {
  return apiRequest<AppointmentResponse>("/appointments/cancel", {
    method: "POST",
    body: input,
  });
}

export async function fetchMyAppointments(): Promise<UserAppointmentsResponse> {
  return apiRequest<UserAppointmentsResponse>("/me/appointments");
}

export async function cancelMyAppointment(
  code: string,
): Promise<AppointmentResponse> {
  return apiRequest<AppointmentResponse>(
    `/me/appointments/${encodeURIComponent(code)}/cancel`,
    { method: "POST" },
  );
}
