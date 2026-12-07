import type { Appointment } from "../api/types";

export const BOOKING_STORAGE_PREFIX = "clinicflow_booking_";
export const BOOKING_STORAGE_MAX_AGE_MS = 30 * 60 * 1000;

export type StoredAppointment = Omit<Appointment, "status" | "canCancel">;

interface StoredEntry {
  savedAt: number;
  appointment: StoredAppointment;
}

function entryKey(code: string): string {
  return `${BOOKING_STORAGE_PREFIX}${code}`;
}

export function toStoredAppointment(
  appointment: Appointment | StoredAppointment,
): StoredAppointment {
  const { code, startsAt, endsAt, patientName, patientPhone, doctor } =
    appointment;
  return { code, startsAt, endsAt, patientName, patientPhone, doctor };
}

export function saveStoredAppointment(
  appointment: Appointment | StoredAppointment,
  now: number = Date.now(),
): void {
  const entry: StoredEntry = {
    savedAt: now,
    appointment: toStoredAppointment(appointment),
  };
  try {
    sessionStorage.setItem(entryKey(appointment.code), JSON.stringify(entry));
  } catch {
    return;
  }
}

export function readStoredAppointment(
  code: string | undefined,
  now: number = Date.now(),
): StoredAppointment | null {
  if (!code) {
    return null;
  }
  try {
    const raw = sessionStorage.getItem(entryKey(code));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredEntry> | null;
    if (
      !parsed ||
      typeof parsed.savedAt !== "number" ||
      !Number.isFinite(parsed.savedAt) ||
      !parsed.appointment ||
      now - parsed.savedAt > BOOKING_STORAGE_MAX_AGE_MS
    ) {
      sessionStorage.removeItem(entryKey(code));
      return null;
    }
    return toStoredAppointment(parsed.appointment);
  } catch {
    return null;
  }
}

export function removeStoredAppointment(code: string): void {
  try {
    sessionStorage.removeItem(entryKey(code));
  } catch {
    return;
  }
}

export function clearStoredAppointments(): void {
  try {
    const keys: string[] = [];
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index);
      if (key && key.startsWith(BOOKING_STORAGE_PREFIX)) {
        keys.push(key);
      }
    }
    keys.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    return;
  }
}
