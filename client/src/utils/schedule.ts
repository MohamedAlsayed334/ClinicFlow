import type { WeeklyScheduleEntry } from "../api/types";
import { ar } from "../content/ar";

const SCHEDULE_TIME_PATTERN = /^([01]\d|2[0-3]):(00|30)$/;
const MAX_SCHEDULE_ENTRIES = 7;

export const SCHEDULE_TIME_OPTIONS: readonly string[] = Array.from(
  { length: 48 },
  (_, index) => {
    const hours = String(Math.floor(index / 2)).padStart(2, "0");
    const minutes = index % 2 === 0 ? "00" : "30";
    return `${hours}:${minutes}`;
  },
);

export function sortWeeklySchedule(
  entries: readonly WeeklyScheduleEntry[],
): WeeklyScheduleEntry[] {
  return [...entries]
    .sort((first, second) => first.dayOfWeek - second.dayOfWeek)
    .map((entry) => ({
      dayOfWeek: entry.dayOfWeek,
      startTime: entry.startTime,
      endTime: entry.endTime,
    }));
}

export function validateWeeklySchedule(
  entries: readonly WeeklyScheduleEntry[],
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (entries.length > MAX_SCHEDULE_ENTRIES) {
    errors.weeklySchedule = ar.admin.schedule.maxEntries;
  }

  const seenDays = new Set<number>();
  entries.forEach((entry, index) => {
    const prefix = `weeklySchedule[${index}]`;

    if (seenDays.has(entry.dayOfWeek)) {
      errors[`${prefix}.dayOfWeek`] = ar.admin.schedule.duplicateDay;
    }
    seenDays.add(entry.dayOfWeek);

    if (
      !SCHEDULE_TIME_PATTERN.test(entry.startTime) ||
      !SCHEDULE_TIME_PATTERN.test(entry.endTime)
    ) {
      errors[`${prefix}.startTime`] = ar.admin.schedule.invalidTime;
      return;
    }

    if (entry.startTime >= entry.endTime) {
      errors[`${prefix}.endTime`] = ar.admin.schedule.invalidRange;
    }
  });

  return errors;
}

export function scheduleSummary(
  entries: readonly WeeklyScheduleEntry[],
): string {
  if (entries.length === 0) {
    return ar.admin.schedule.none;
  }
  return sortWeeklySchedule(entries)
    .map(
      (entry) =>
        `${ar.weekdays[entry.dayOfWeek]} ${entry.startTime}–${entry.endTime}`,
    )
    .join(" · ");
}

export function schedulesMatch(
  first: readonly WeeklyScheduleEntry[],
  second: readonly WeeklyScheduleEntry[],
): boolean {
  return (
    JSON.stringify(sortWeeklySchedule(first)) ===
    JSON.stringify(sortWeeklySchedule(second))
  );
}
