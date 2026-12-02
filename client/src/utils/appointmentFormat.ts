import type { AppointmentDto } from "../api/types";
import { ar } from "../content/ar";

export function formatAppointmentStatus(
  status: AppointmentDto["status"],
): string {
  return ar.booking.statusLabels[status];
}

export function formatPaymentBadgeLabel(
  paymentMethod: AppointmentDto["paymentMethod"],
  paymentStatus: AppointmentDto["paymentStatus"],
): string {
  const methodLabel = ar.booking.paymentMethodLabels[paymentMethod];
  const statusLabel = ar.booking.paymentStatusLabels[paymentStatus];
  return `${methodLabel} — ${statusLabel}`;
}

export function formatCheckInBadgeLabel(checkedInAt: string | null): string {
  return checkedInAt
    ? ar.booking.checkInLabels.checkedIn
    : ar.booking.checkInLabels.notCheckedIn;
}

export function normalizeBookingCode(raw: string): string {
  return raw.trim().toUpperCase();
}
