import { apiFetch } from "./client";
import type {
  AppointmentDto,
  AppointmentResponse,
  CreateAppointmentPayload,
  CreateAppointmentResponse,
  GuestAppointmentCredentials,
  MyAppointmentsResponse,
} from "./types";

export async function createAppointment(
  payload: CreateAppointmentPayload,
): Promise<CreateAppointmentResponse> {
  return apiFetch<CreateAppointmentResponse>("/appointments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function lookupAppointment(
  credentials: GuestAppointmentCredentials,
): Promise<AppointmentDto> {
  const query = new URLSearchParams({
    code: credentials.code,
    phone: credentials.phone,
  });
  const response = await apiFetch<AppointmentResponse>(
    `/appointments/lookup?${query.toString()}`,
  );
  return response.appointment;
}

export async function cancelGuestAppointment(
  credentials: GuestAppointmentCredentials,
): Promise<AppointmentDto> {
  const response = await apiFetch<AppointmentResponse>("/appointments/cancel", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
  return response.appointment;
}

export async function rescheduleGuestAppointment(
  credentials: GuestAppointmentCredentials & { startsAt: string },
): Promise<AppointmentDto> {
  const response = await apiFetch<AppointmentResponse>(
    "/appointments/reschedule",
    {
      method: "POST",
      body: JSON.stringify(credentials),
    },
  );
  return response.appointment;
}

export async function listMyAppointments(): Promise<MyAppointmentsResponse> {
  return apiFetch<MyAppointmentsResponse>("/me/appointments");
}

export async function cancelMyAppointment(
  code: string,
): Promise<AppointmentDto> {
  const response = await apiFetch<AppointmentResponse>(
    `/me/appointments/${encodeURIComponent(code)}/cancel`,
    { method: "POST" },
  );
  return response.appointment;
}
