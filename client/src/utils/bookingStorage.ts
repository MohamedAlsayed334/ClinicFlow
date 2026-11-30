import type { AppointmentDto } from "../api/types";

const STORAGE_PREFIX = "cf_booking_";

export function saveRecentBooking(appointment: AppointmentDto): void {
  try {
    sessionStorage.setItem(
      `${STORAGE_PREFIX}${appointment.code.toUpperCase()}`,
      JSON.stringify(appointment),
    );
  } catch {
    return;
  }
}

export function loadRecentBooking(code: string): AppointmentDto | null {
  try {
    const raw = sessionStorage.getItem(
      `${STORAGE_PREFIX}${code.trim().toUpperCase()}`,
    );
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as AppointmentDto;
  } catch {
    return null;
  }
}
