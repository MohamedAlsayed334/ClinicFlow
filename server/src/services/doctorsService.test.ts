import { describe, expect, it } from "vitest";
import { buildWorkingHoursLabel } from "./doctorsService.js";

describe("buildWorkingHoursLabel", () => {
  it("returns an empty label when there is no schedule", () => {
    expect(buildWorkingHoursLabel([])).toBe("");
  });

  it("keeps the range when every day has the same time range", () => {
    expect(
      buildWorkingHoursLabel([
        { dayOfWeek: 0, startTime: "10:00", endTime: "18:00" },
        { dayOfWeek: 1, startTime: "10:00", endTime: "18:00" },
        { dayOfWeek: 2, startTime: "10:00", endTime: "18:00" },
      ]),
    ).toBe("10:00 - 18:00");
  });

  it("returns the most common range when days have different time ranges", () => {
    expect(
      buildWorkingHoursLabel([
        { dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: 1, startTime: "14:00", endTime: "16:00" },
        { dayOfWeek: 2, startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: 3, startTime: "14:00", endTime: "16:00" },
        { dayOfWeek: 4, startTime: "10:00", endTime: "12:00" },
      ]),
    ).toBe("10:00 - 12:00");
  });

  it("does not span from the earliest start to the latest end", () => {
    expect(
      buildWorkingHoursLabel([
        { dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: 1, startTime: "14:00", endTime: "16:00" },
        { dayOfWeek: 2, startTime: "10:00", endTime: "12:00" },
      ]),
    ).toBe("10:00 - 12:00");
  });
});
