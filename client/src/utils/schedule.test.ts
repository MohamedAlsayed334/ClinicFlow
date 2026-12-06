import { describe, expect, it } from "vitest";
import { ar } from "../content/ar";
import { formatScheduleTime, validateSchedule } from "./schedule";

describe("validateSchedule", () => {
  it("requires at least one working day", () => {
    expect(validateSchedule([])).toEqual({
      generalError: ar.admin.doctorForm.atLeastOneDay,
      dayErrors: {},
    });
  });

  it("rejects a day whose end time is not after its start time", () => {
    const result = validateSchedule([
      { dayOfWeek: 0, startTime: "17:00", endTime: "09:00" },
    ]);

    expect(result.dayErrors[0]).toBe(ar.admin.doctorForm.invalidTimeRange);
  });

  it("accepts a valid 30-minute schedule", () => {
    const result = validateSchedule([
      { dayOfWeek: 0, startTime: "09:00", endTime: "17:00" },
      { dayOfWeek: 2, startTime: "10:30", endTime: "13:00" },
    ]);

    expect(result).toEqual({ dayErrors: {} });
  });
});

describe("formatScheduleTime", () => {
  it("formats 24-hour values with Arabic periods and Western digits", () => {
    expect(formatScheduleTime("09:00")).toBe("9:00 ص");
    expect(formatScheduleTime("17:30")).toBe("5:30 م");
    expect(formatScheduleTime("00:00")).toBe("12:00 ص");
  });
});
