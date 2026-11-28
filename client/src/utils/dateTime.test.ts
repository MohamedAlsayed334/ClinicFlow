import { describe, it, expect } from "vitest";
import {
  formatCairoSlotTime,
  formatCairoSlotSummary,
  buildSevenCairoDays,
} from "./dateTime";

describe("Cairo dateTime helpers", () => {
  it("formats UTC ISO slot time in Africa/Cairo with Western digits", () => {
    const morning = formatCairoSlotTime("2026-11-29T08:00:00.000Z");
    const afternoon = formatCairoSlotTime("2026-11-29T12:30:00.000Z");

    expect(morning).toMatch(/10:00/);
    expect(afternoon).toMatch(/0?2:30/);
    expect(morning).not.toMatch(/[٠-٩]/);
    expect(afternoon).not.toMatch(/[٠-٩]/);
  });

  it("builds 7 consecutive Cairo days starting from reference date", () => {
    const refDate = new Date("2026-11-29T10:00:00.000Z");
    const days = buildSevenCairoDays(refDate);

    expect(days).toHaveLength(7);
    expect(days[0].date).toBe("2026-11-29");
    expect(days[0].isToday).toBe(true);
    expect(days[1].date).toBe("2026-11-30");
    expect(days[1].isTomorrow).toBe(true);
    expect(days[6].date).toBe("2026-12-05");
  });

  it("formats full slot summary with weekday and Western digits", () => {
    const summary = formatCairoSlotSummary("2026-11-29T08:00:00.000Z");
    expect(summary).toContain("الأحد");
    expect(summary).toContain("29");
    expect(summary).toContain("10:00");
  });
});
