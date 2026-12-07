const CAIRO_TIME_ZONE = "Africa/Cairo";
const ARABIC_LATN_LOCALE = "ar-EG-u-nu-latn";

const timeFormatter = new Intl.DateTimeFormat(ARABIC_LATN_LOCALE, {
  timeZone: CAIRO_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateFormatter = new Intl.DateTimeFormat(ARABIC_LATN_LOCALE, {
  timeZone: CAIRO_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

const cairoIsoPartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAIRO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getCairoTodayIsoDate(date: Date = new Date()): string {
  const parts = cairoIsoPartsFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

export function formatCairoTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return timeFormatter.format(date);
}

export function formatCairoDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return dateFormatter.format(date);
}

export function formatCairoDateTime(isoString: string): string {
  const formattedDate = formatCairoDate(isoString);
  const formattedTime = formatCairoTime(isoString);
  if (!formattedDate || !formattedTime) {
    return "";
  }
  return `${formattedDate} · ${formattedTime}`;
}
