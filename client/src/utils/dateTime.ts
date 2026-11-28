import { ar } from "../content/ar";

const CAIRO_TIME_ZONE = "Africa/Cairo";
const HORIZON_DAYS = 7;

export interface CairoDayDescriptor {
  date: string;
  weekdayName: string;
  dayNumber: string;
  label: string;
  isToday: boolean;
  isTomorrow: boolean;
}

const cairoIsoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAIRO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const cairoWeekdayEnFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAIRO_TIME_ZONE,
  weekday: "short",
});

const cairoDayNumFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAIRO_TIME_ZONE,
  day: "numeric",
});

const cairoMonthArFormatter = new Intl.DateTimeFormat("ar-EG", {
  timeZone: CAIRO_TIME_ZONE,
  month: "long",
  numberingSystem: "latn",
});

const cairoTimePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAIRO_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const WEEKDAY_INDEX_BY_SHORT: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getCairoWeekdayIndex(date: Date): number {
  const shortName = cairoWeekdayEnFormatter.format(date);
  return WEEKDAY_INDEX_BY_SHORT[shortName] ?? 0;
}

function parseIsoDateParts(isoDate: string): [number, number, number] {
  const [year, month, day] = isoDate.split("-").map(Number);
  return [year, month, day];
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = parseIsoDateParts(isoDate);
  const utcDate = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0));
  return utcDate.toISOString().slice(0, 10);
}

function getDateForCairoIsoDate(isoDate: string): Date {
  const [year, month, day] = parseIsoDateParts(isoDate);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

export function getCairoIsoDate(date: Date = new Date()): string {
  return cairoIsoDateFormatter.format(date);
}

export function formatCairoSlotTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const parts = cairoTimePartsFormatter.formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const dayPeriod = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
  const periodAr = dayPeriod === "AM" ? ar.common.amPeriod : ar.common.pmPeriod;
  const paddedHour = hour.padStart(2, "0");
  return `${paddedHour}:${minute} ${periodAr}`;
}

export function formatCairoSlotSummary(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const weekdayName = ar.weekdays[getCairoWeekdayIndex(date)] ?? "";
  const dayNum = cairoDayNumFormatter.format(date);
  const monthName = cairoMonthArFormatter.format(date);
  const timeLabel = formatCairoSlotTime(isoString);
  return `${weekdayName} ${dayNum} ${monthName} • ${timeLabel}`;
}

export function buildSevenCairoDays(
  now: Date = new Date(),
): CairoDayDescriptor[] {
  const todayIso = getCairoIsoDate(now);
  const days: CairoDayDescriptor[] = [];

  for (let offset = 0; offset < HORIZON_DAYS; offset += 1) {
    const isoDate = addDaysToIsoDate(todayIso, offset);
    const probeDate = getDateForCairoIsoDate(isoDate);
    const weekdayName = ar.weekdays[getCairoWeekdayIndex(probeDate)] ?? "";
    const dayNumber = cairoDayNumFormatter.format(probeDate);
    days.push({
      date: isoDate,
      weekdayName,
      dayNumber,
      label: `${weekdayName} ${dayNumber}`,
      isToday: offset === 0,
      isTomorrow: offset === 1,
    });
  }

  return days;
}
