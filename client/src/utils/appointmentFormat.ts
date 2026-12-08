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

export function getStatusBadgeClass(status: AppointmentDto["status"]): string {
  if (status === "confirmed") return "cf-badge-success";
  if (status === "no_show") return "cf-badge-warning";
  return "cf-badge-danger";
}

export function getPaymentBadgeClass(
  paymentStatus: AppointmentDto["paymentStatus"],
): string {
  if (paymentStatus === "paid") {
    return "cf-badge-success";
  }
  if (paymentStatus === "failed") {
    return "cf-badge-danger";
  }
  if (paymentStatus === "pending" || paymentStatus === "refund_pending") {
    return "cf-badge-warning";
  }
  return "cf-badge-neutral";
}

export function getCheckInBadgeClass(checkedInAt: string | null): string {
  return checkedInAt ? "cf-badge-success" : "cf-badge-neutral";
}

export function sortUpcomingAppointments(
  appointments: readonly AppointmentDto[],
): AppointmentDto[] {
  return [...appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function sortPastAppointments(
  appointments: readonly AppointmentDto[],
): AppointmentDto[] {
  return [...appointments].sort((a, b) => b.startsAt.localeCompare(a.startsAt));
}

export function normalizeBookingCode(raw: string): string {
  return raw.trim().toUpperCase();
}
