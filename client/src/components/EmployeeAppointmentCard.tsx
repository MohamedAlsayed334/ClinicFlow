import { useState } from "react";
import type { AppointmentDto, QueueAppointmentDto } from "../api/types";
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
import { CalendarIcon, MapPinIcon, WalletIcon } from "./Icons";

export type EmployeeDeskAppointment =
  | QueueAppointmentDto
  | (AppointmentDto & {
      doctor: AppointmentDto["doctor"] & { consultationFee?: number };
    });

interface EmployeeAppointmentCardProps {
  appointment: EmployeeDeskAppointment;
  highlightBadge?: string;
  onCheckIn: (code: string, phone: string) => Promise<void>;
  onRecordCash: (code: string, phone: string) => Promise<void>;
  onReschedule?: (appointment: EmployeeDeskAppointment) => Promise<void> | void;
  onNoShow?: (code: string, phone: string) => Promise<void>;
}

export function EmployeeAppointmentCard({
  appointment,
  highlightBadge,
  onCheckIn,
  onRecordCash,
  onReschedule,
  onNoShow,
}: EmployeeAppointmentCardProps) {
  const [checkingIn, setCheckingIn] = useState(false);
  const [recordingCash, setRecordingCash] = useState(false);
  const [markingNoShow, setMarkingNoShow] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isConfirmed = appointment.status === "confirmed";
  const canCheckIn = isConfirmed && appointment.checkedInAt === null;
  const canRecordCash =
    isConfirmed &&
    appointment.paymentMethod === "cash" &&
    appointment.paymentStatus === "pending";
  const canManageNoShow = isConfirmed && appointment.checkedInAt === null;
  const isOnlinePending =
    isConfirmed &&
    appointment.paymentMethod === "online" &&
    appointment.paymentStatus === "pending";
  const consultationFee = appointment.doctor.consultationFee;

  const handleCheckIn = async () => {
    setCheckingIn(true);
    setActionError(null);
    try {
      await onCheckIn(appointment.code, appointment.patientPhone);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setCheckingIn(false);
    }
  };

  const handleRecordCash = async () => {
    setRecordingCash(true);
    setActionError(null);
    try {
      await onRecordCash(appointment.code, appointment.patientPhone);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setRecordingCash(false);
    }
  };

  const handleNoShow = async () => {
    if (!onNoShow) return;
    setMarkingNoShow(true);
    setActionError(null);
    try {
      await onNoShow(appointment.code, appointment.patientPhone);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setMarkingNoShow(false);
    }
  };

  return (
    <Card>
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
        <div>
          {highlightBadge && (
            <span className="cf-specialty-pill mb-2">{highlightBadge}</span>
          )}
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

      <div className="row g-3 mb-3">
        <div className="col-12 col-md-4">
          <div className="cf-muted-box p-3 h-100">
            <div className="small text-secondary mb-1">
              {ar.booking.patientNameLabel}
            </div>
            <div className="fw-bold">{appointment.patientName}</div>
            <div className="small text-secondary mt-1">
              {`${ar.booking.patientPhoneLabel}: `}
              <span className="cf-ltr-inline fw-semibold">
                {appointment.patientPhone}
              </span>
            </div>
            {appointment.bookedByName && (
              <div className="small text-secondary mt-1">
                {`${ar.employeeDesk.bookedByLabel}: `}
                <span className="fw-semibold">{appointment.bookedByName}</span>
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="cf-muted-box p-3 h-100">
            <div className="small text-secondary mb-1">
              {ar.booking.doctorLabel}
            </div>
            <div className="fw-bold">{appointment.doctor.nameAr}</div>
            <div className="small text-secondary d-flex align-items-start gap-1 mt-1">
              <MapPinIcon
                size={15}
                className="text-primary flex-shrink-0 mt-1"
              />
              <span>{appointment.doctor.clinicName}</span>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="cf-muted-box p-3 h-100">
            <div className="small text-secondary mb-1">
              {ar.employeeDesk.fixedFeeLabel}
            </div>
            <div className="fw-bold d-flex align-items-center gap-2">
              <WalletIcon className="text-primary flex-shrink-0" />
              <span className="cf-ltr-inline fs-5 text-primary">
                {consultationFee !== undefined
                  ? `${consultationFee} ${ar.common.currency}`
                  : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {actionError && (
        <Alert variant="danger" className="mb-3">
          {actionError}
        </Alert>
      )}

      {!isConfirmed ? (
        <Alert variant="danger">
          {ar.employeeDesk.cancelledCheckInBlocked}
        </Alert>
      ) : (
        <div className="d-flex flex-column gap-2 pt-2 border-top">
          {isOnlinePending && (
            <Alert variant="info">{ar.employeeDesk.onlinePendingNote}</Alert>
          )}

          <div className="d-flex flex-wrap gap-2">
            {canCheckIn && (
              <Button
                type="button"
                variant="primary"
                loading={checkingIn}
                disabled={recordingCash}
                onClick={() => void handleCheckIn()}
              >
                {checkingIn
                  ? ar.employeeDesk.checkInSubmitting
                  : ar.employeeDesk.checkInButton}
              </Button>
            )}

            {canRecordCash && (
              <Button
                type="button"
                variant="outline"
                loading={recordingCash}
                disabled={checkingIn}
                onClick={() => void handleRecordCash()}
              >
                {recordingCash
                  ? ar.employeeDesk.recordCashSubmitting
                  : consultationFee !== undefined
                    ? `${ar.employeeDesk.recordCashButton} (${consultationFee} ${ar.common.currency})`
                    : ar.employeeDesk.recordCashButton}
              </Button>
            )}

            {canManageNoShow && onReschedule && (
              <Button
                type="button"
                variant="outline"
                disabled={checkingIn || recordingCash || markingNoShow}
                onClick={() => void onReschedule(appointment)}
              >
                {ar.employeeDesk.actionReschedule}
              </Button>
            )}

            {canManageNoShow && onNoShow && (
              <Button
                type="button"
                variant="danger"
                loading={markingNoShow}
                disabled={checkingIn || recordingCash}
                onClick={() => void handleNoShow()}
              >
                {ar.employeeDesk.actionNoShow}
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
