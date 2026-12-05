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
