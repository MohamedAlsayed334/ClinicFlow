import type { WeeklyScheduleEntry } from "../api/types";
import { ar } from "../content/ar";

export const WEEKDAY_NUMBERS = [0, 1, 2, 3, 4, 5, 6] as const;

export const DEFAULT_START_TIME = "09:00";
export const DEFAULT_END_TIME = "17:00";

export const TIME_OPTIONS: ReadonlyArray<string> = Array.from(
  { length: 48 },
  (_, index) => {
    const hours = Math.floor(index / 2);
    const minutes = index % 2 === 0 ? "00" : "30";
    return `${String(hours).padStart(2, "0")}:${minutes}`;
  },
);

export function formatScheduleTime(value: string): string {
  const [rawHours, rawMinutes] = value.split(":");
  const hours = Number(rawHours);
  const minutes = Number(rawMinutes);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return value;
  }

  const period = hours < 12 ? ar.admin.doctorForm.am : ar.admin.doctorForm.pm;
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHours}:${String(minutes).padStart(2, "0")} ${period}`;
}

export interface ScheduleValidationResult {
  generalError?: string;
  dayErrors: Record<number, string>;
}

export function validateSchedule(
  schedule: ReadonlyArray<WeeklyScheduleEntry>,
): ScheduleValidationResult {
  if (schedule.length === 0) {
    return {
      generalError: ar.admin.doctorForm.atLeastOneDay,
      dayErrors: {},
    };
  }

  const dayErrors: Record<number, string> = {};

  for (const entry of schedule) {
    if (
      !TIME_OPTIONS.includes(entry.startTime) ||
      !TIME_OPTIONS.includes(entry.endTime)
    ) {
      dayErrors[entry.dayOfWeek] = ar.admin.doctorForm.invalidTimeStep;
      continue;
    }

    if (entry.startTime >= entry.endTime) {
      dayErrors[entry.dayOfWeek] = ar.admin.doctorForm.invalidTimeRange;
    }
  }

  return { dayErrors };
}
