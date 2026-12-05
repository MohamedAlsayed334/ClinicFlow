import { DateTime } from "luxon";
import { ar } from "../content/ar.js";

const CAIRO_ZONE = "Africa/Cairo";

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export function parseSingleQueryString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

export function readPaginationParams(
  query: Record<string, unknown>,
  fields: Record<string, string>,
): PaginationParams {
  let page = 1;
  if (query.page !== undefined) {
    const raw = parseSingleQueryString(query.page);
    const parsed = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(parsed) || parsed < 1) {
      fields.page = ar.invalidPage;
    } else {
      page = parsed;
    }
  }

  let pageSize = 10;
  if (query.pageSize !== undefined) {
    const raw = parseSingleQueryString(query.pageSize);
    const parsed = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
      fields.pageSize = ar.invalidPageSize;
    } else {
      pageSize = parsed;
    }
  }

  return { page, pageSize };
}

export function isValidCairoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  return DateTime.fromISO(value, { zone: CAIRO_ZONE }).isValid;
}
