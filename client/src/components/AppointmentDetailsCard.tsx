import { useState } from "react";
import type { AppointmentDto } from "../api/types";
import { ar } from "../content/ar";
import {
  formatAppointmentStatus,
  formatCheckInBadgeLabel,
  formatPaymentBadgeLabel,
} from "../utils/appointmentFormat";
import { formatCairoSlotSummary } from "../utils/dateTime";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Card } from "./Card";
import { ConfirmDialog } from "./ConfirmDialog";
import { CalendarIcon, MapPinIcon } from "./Icons";

interface AppointmentDetailsCardProps {
  appointment: AppointmentDto;
  showKeepCodeReminder?: boolean;
  onCancelAppointment: (code: string, phone: string) => Promise<void>;
}

function getStatusBadgeClass(status: AppointmentDto["status"]): string {
  return status === "confirmed" ? "cf-badge-success" : "cf-badge-danger";
}

function getPaymentBadgeClass(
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

function getCheckInBadgeClass(checkedInAt: string | null): string {
  return checkedInAt ? "cf-badge-success" : "cf-badge-neutral";
}

export function AppointmentDetailsCard({
  appointment,
  showKeepCodeReminder = false,
  onCancelAppointment,
}: AppointmentDetailsCardProps) {
  const [copied, setCopied] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const handleCopyCode = async () => {
    if (!navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(appointment.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirmCancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      await onCancelAppointment(appointment.code, appointment.patientPhone);
      setConfirmOpen(false);
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Card>
        <div className="cf-booking-code-box d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 mb-4">
          <div>
            <div className="small text-secondary fw-semibold mb-1">
              {ar.booking.codeLabel}
            </div>
            <div className="cf-booking-code-text cf-ltr-inline">
              {appointment.code}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => void handleCopyCode()}
          >
            {copied ? ar.booking.copiedCodeLabel : ar.booking.copyCodeButton}
          </Button>
        </div>

        {showKeepCodeReminder && (
          <Alert
            variant="info"
            title={ar.booking.keepCodeReminderTitle}
            className="mb-4"
          >
            {ar.booking.keepCodeReminderBody}
          </Alert>
        )}

        <div className="d-flex flex-wrap gap-2 mb-4">
          <span
            className={`cf-badge ${getStatusBadgeClass(appointment.status)}`}
          >
            {`${ar.booking.appointmentStatusLabel}: ${formatAppointmentStatus(appointment.status)}`}
          </span>
          <span
            className={`cf-badge ${getPaymentBadgeClass(appointment.paymentStatus)}`}
          >
            {`${ar.booking.paymentBadgeLabel}: ${formatPaymentBadgeLabel(
              appointment.paymentMethod,
              appointment.paymentStatus,
            )}`}
          </span>
          <span
            className={`cf-badge ${getCheckInBadgeClass(appointment.checkedInAt)}`}
          >
            {`${ar.booking.checkInBadgeLabel}: ${formatCheckInBadgeLabel(
              appointment.checkedInAt,
            )}`}
          </span>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 bg-light h-100">
              <div className="small text-secondary mb-1">
                {ar.booking.doctorLabel}
              </div>
              <div className="fw-bold">{appointment.doctor.nameAr}</div>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 bg-light h-100">
              <div className="small text-secondary mb-1">
                {ar.booking.clinicLabel}
              </div>
              <div className="fw-bold d-flex align-items-start gap-2">
                <MapPinIcon className="text-primary flex-shrink-0 mt-1" />
                <span>
                  {`${appointment.doctor.clinicName} — ${appointment.doctor.clinicAddress}`}
                </span>
              </div>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 bg-light h-100">
              <div className="small text-secondary mb-1">
                {ar.booking.dateTimeLabel}
              </div>
              <div className="fw-bold d-flex align-items-center gap-2">
                <CalendarIcon className="text-primary flex-shrink-0" />
                <span>{formatCairoSlotSummary(appointment.startsAt)}</span>
              </div>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 bg-light h-100">
              <div className="small text-secondary mb-1">
                {ar.booking.patientNameLabel}
              </div>
              <div className="fw-bold">{appointment.patientName}</div>
              <div className="small text-secondary mt-1">
                {`${ar.booking.patientPhoneLabel}: `}
                <span className="cf-ltr-inline fw-semibold text-dark">
                  {appointment.patientPhone}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-top pt-3">
          {appointment.status === "cancelled" ? (
            <Alert variant="danger" title={ar.booking.cancelledBannerTitle}>
              {appointment.cancelledBy
                ? ar.booking.cancelledByLabels[appointment.cancelledBy]
                : ar.booking.statusLabels.cancelled}
            </Alert>
          ) : appointment.canCancel ? (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <Button
                type="button"
                variant="outline"
                className="text-danger border-danger"
                onClick={() => {
                  setCancelError(null);
                  setConfirmOpen(true);
                }}
              >
                {ar.booking.cancelButton}
              </Button>
            </div>
          ) : (
            <Alert variant="warning">{ar.booking.cancelWindowClosedHint}</Alert>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        title={ar.booking.cancelDialogTitle}
        description={ar.booking.cancelDialogBody}
        confirmLabel={
          cancelling
            ? ar.booking.cancelSubmitting
            : ar.booking.cancelDialogConfirm
        }
        cancelLabel={ar.booking.cancelDialogClose}
        loading={cancelling}
        error={cancelError}
        onConfirm={() => void handleConfirmCancel()}
        onClose={() => setConfirmOpen(false)}
      />
    </>
  );
}
