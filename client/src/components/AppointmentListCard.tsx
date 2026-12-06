import { useState } from "react";
import { cancelMyAppointment } from "../api/appointmentsApi";
import type { AppointmentDto } from "../api/types";
import { ar } from "../content/ar";
import {
  formatAppointmentStatus,
  formatCheckInBadgeLabel,
  formatPaymentBadgeLabel,
  getCheckInBadgeClass,
  getPaymentBadgeClass,
  getStatusBadgeClass,
} from "../utils/appointmentFormat";
import { formatCairoSlotSummary } from "../utils/dateTime";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Card } from "./Card";
import { ConfirmDialog } from "./ConfirmDialog";
import { CalendarIcon, MapPinIcon } from "./Icons";
import { OnlinePaymentAction } from "./OnlinePaymentAction";

interface AppointmentListCardProps {
  appointment: AppointmentDto;
  onCancelled: (appointment: AppointmentDto) => void;
}

export function AppointmentListCard({
  appointment,
  onCancelled,
}: AppointmentListCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const handleConfirmCancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      const updated = await cancelMyAppointment(appointment.code);
      onCancelled(updated);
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
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
          <div>
            <div className="fw-bold d-flex align-items-center gap-2">
              <CalendarIcon className="text-primary flex-shrink-0" />
              <span>{formatCairoSlotSummary(appointment.startsAt)}</span>
            </div>
            <div className="small text-secondary mt-1">
              {`${ar.booking.codeLabel}: `}
              <span className="cf-ltr-inline fw-semibold">
                {appointment.code}
              </span>
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2">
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
        </div>

        <h3 className="h5 fw-bold mb-1">{appointment.doctor.nameAr}</h3>
        <p className="text-secondary small d-flex align-items-start gap-2 mb-3">
          <MapPinIcon className="text-primary flex-shrink-0 mt-1" />
          <span>{`${appointment.doctor.clinicName} — ${appointment.doctor.clinicAddress}`}</span>
        </p>

        {appointment.status === "cancelled" ? (
          <Alert variant="danger" title={ar.booking.cancelledBannerTitle}>
            {appointment.cancelledBy
              ? ar.booking.cancelledByLabels[appointment.cancelledBy]
              : ar.booking.statusLabels.cancelled}
          </Alert>
        ) : (
          <>
            <OnlinePaymentAction appointment={appointment} className="mb-3" />
            {appointment.canCancel ? (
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
            ) : (
              <Alert variant="warning">
                {ar.myAppointments.cancelWindowClosed}
              </Alert>
            )}
          </>
        )}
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
