import { describe, expect, it } from "vitest";
import { ar } from "../content/ar";
import {
  scheduleSummary,
  schedulesMatch,
  sortWeeklySchedule,
  validateWeeklySchedule,
} from "./schedule";

describe("weekly schedule helpers", () => {
  it("sorts entries by weekday and formats an Arabic summary", () => {
    const entries = [
      { dayOfWeek: 2, startTime: "10:00", endTime: "14:00" },
      { dayOfWeek: 0, startTime: "09:00", endTime: "17:00" },
    ];

    expect(sortWeeklySchedule(entries).map((entry) => entry.dayOfWeek)).toEqual(
      [0, 2],
    );
    expect(scheduleSummary(entries)).toBe(
      "الأحد 09:00–17:00 · الثلاثاء 10:00–14:00",
    );
    expect(scheduleSummary([])).toBe(ar.admin.schedule.none);
  });

  it("rejects duplicate weekdays, inverted ranges and off-boundary times", () => {
    const errors = validateWeeklySchedule([
      { dayOfWeek: 1, startTime: "09:00", endTime: "17:00" },
      { dayOfWeek: 1, startTime: "10:00", endTime: "11:00" },
      { dayOfWeek: 2, startTime: "18:00", endTime: "09:00" },
      { dayOfWeek: 3, startTime: "09:15", endTime: "10:00" },
    ]);

    expect(errors["weeklySchedule[1].dayOfWeek"]).toBe(
      ar.admin.schedule.duplicateDay,
    );
    expect(errors["weeklySchedule[2].endTime"]).toBe(
      ar.admin.schedule.invalidRange,
    );
    expect(errors["weeklySchedule[3].startTime"]).toBe(
      ar.admin.schedule.invalidTime,
    );
  });

  it("accepts a valid schedule without errors", () => {
    expect(
      validateWeeklySchedule([
        { dayOfWeek: 0, startTime: "09:00", endTime: "17:00" },
        { dayOfWeek: 4, startTime: "13:30", endTime: "20:00" },
      ]),
    ).toEqual({});
  });

  it("compares schedules regardless of entry order", () => {
    const first = [
      { dayOfWeek: 1, startTime: "09:00", endTime: "12:00" },
      { dayOfWeek: 0, startTime: "09:00", endTime: "12:00" },
    ];
    const second = [
      { dayOfWeek: 0, startTime: "09:00", endTime: "12:00" },
      { dayOfWeek: 1, startTime: "09:00", endTime: "12:00" },
    ];

    expect(schedulesMatch(first, second)).toBe(true);
    expect(
      schedulesMatch(first, [
        { dayOfWeek: 0, startTime: "09:00", endTime: "13:00" },
      ]),
    ).toBe(false);
  });
});
