import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  cancelMyAppointment,
  fetchMyAppointments,
  isApiError,
  isUnauthorizedError,
} from "../api";
import type { Appointment, UserAppointmentsResponse } from "../api/types";
import {
  Alert,
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Spinner,
  StatusPill,
} from "../components/ui";
import { ar } from "../content/ar";
import { formatCairoDateTime } from "../utils/dateTime";

interface AppointmentCardProps {
  appointment: Appointment;
  isUpcoming: boolean;
  onCancel: (appointment: Appointment) => void;
}

function AppointmentCard({
  appointment,
  isUpcoming,
  onCancel,
}: AppointmentCardProps) {
  const isConfirmed = appointment.status === "confirmed";
  const statusLabel = isConfirmed
    ? ar.myAppointments.statusConfirmed
    : ar.myAppointments.statusCancelled;

  return (
    <Card padding="md">
      <div className="d-flex flex-column flex-lg-row align-items-start justify-content-between gap-3">
        <div className="d-flex align-items-start gap-3">
          <Avatar name={appointment.doctor.nameAr} size="md" />
          <div>
            <h3 className="h6 fw-bold mb-1">{appointment.doctor.nameAr}</h3>
            <p className="text-body-secondary small mb-1">
              {appointment.doctor.titleAr}
            </p>
            <p className="fw-semibold mb-1">
              {formatCairoDateTime(appointment.startsAt)}
            </p>
            <p className="text-body-secondary small mb-1">
              {appointment.doctor.clinicName} ·{" "}
              {appointment.doctor.clinicAddress}
            </p>
            <p className="small mb-0">
              <span className="text-body-secondary">
                {ar.myAppointments.codeLabel}:{" "}
              </span>
              <span className="fw-bold">{appointment.code}</span>
              <span className="text-body-secondary">
                {" "}
                · {ar.myAppointments.feeLabel}:{" "}
              </span>
              <span className="fw-semibold">
                {appointment.doctor.consultationFee}{" "}
                {ar.myAppointments.currency}
              </span>
            </p>
          </div>
        </div>

        <div className="d-flex flex-column align-items-start align-items-lg-end gap-2">
          <StatusPill
            label={statusLabel}
            tone={isConfirmed ? "success" : "danger"}
          />
          {isUpcoming && isConfirmed && appointment.canCancel ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onCancel(appointment)}
            >
              {ar.myAppointments.cancelButton}
            </Button>
          ) : null}
          {isUpcoming && isConfirmed && !appointment.canCancel ? (
            <div className="d-flex flex-column align-items-start align-items-lg-end gap-1">
              <Button variant="outline" size="sm" disabled>
                {ar.myAppointments.cancelButton}
              </Button>
              <span className="small text-body-secondary cf-card-note">
                {ar.myAppointments.cannotCancelHint}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

export default function MyAppointmentsPage() {
  const [data, setData] = useState<UserAppointmentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCanRetry, setErrorCanRetry] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setError(null);
    setErrorCanRetry(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetchMyAppointments();
        if (active) {
          setData(response);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(isApiError(err) ? err.message : ar.errors.generic);
          setErrorCanRetry(!isUnauthorizedError(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  function openCancelDialog(appointment: Appointment) {
    setSuccessMessage(null);
    setCancelError(null);
    setCancelTarget(appointment);
  }

  function closeCancelDialog() {
    if (cancelling) {
      return;
    }
    setCancelTarget(null);
    setCancelError(null);
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) {
      return;
    }

    setCancelling(true);
    setCancelError(null);

    try {
      const response = await cancelMyAppointment(cancelTarget.code);
      setData((prev) => {
        if (!prev) {
          return prev;
        }
        const replace = (appointment: Appointment) =>
          appointment.code === response.appointment.code
            ? response.appointment
            : appointment;
        return {
          upcoming: prev.upcoming.map(replace),
          past: prev.past.map(replace),
        };
      });
      setCancelTarget(null);
      setSuccessMessage(ar.myAppointments.cancelSuccess);
    } catch (err) {
      if (isApiError(err)) {
        if (err.code === "CANCEL_WINDOW_PASSED") {
          setCancelError(ar.myAppointments.cancelWindowPassed);
          setReloadKey((prev) => prev + 1);
        } else if (err.code === "ALREADY_CANCELLED") {
          setCancelError(ar.myAppointments.alreadyCancelled);
          setReloadKey((prev) => prev + 1);
        } else {
          setCancelError(err.message);
        }
      } else {
        setCancelError(ar.errors.generic);
      }
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="container py-4 py-md-5">
      <div className="mb-4">
        <h1 className="h3 fw-bold mb-1">{ar.myAppointments.title}</h1>
        <p className="text-body-secondary mb-0">{ar.myAppointments.subtitle}</p>
      </div>

      {successMessage ? (
        <Alert
          variant="success"
          className="mb-3"
          onClose={() => setSuccessMessage(null)}
        >
          {successMessage}
        </Alert>
      ) : null}

      {loading ? (
        <Card padding="lg">
          <Spinner />
        </Card>
      ) : error ? (
        <ErrorState
          title={ar.myAppointments.loadErrorTitle}
          message={error}
          onRetry={errorCanRetry ? retryLoad : undefined}
        />
      ) : data ? (
        <div className="d-flex flex-column gap-4">
          <section aria-labelledby="upcoming-appointments-title">
            <h2 id="upcoming-appointments-title" className="h5 fw-bold mb-3">
              {ar.myAppointments.upcomingTitle}
            </h2>
            {data.upcoming.length === 0 ? (
              <EmptyState
                title={ar.myAppointments.upcomingEmptyTitle}
                description={ar.myAppointments.upcomingEmptyDescription}
                action={
                  <Link to="/doctors" className="cf-btn cf-btn--primary">
                    {ar.myAppointments.browseDoctors}
                  </Link>
                }
              />
            ) : (
              <div className="d-flex flex-column gap-3">
                {data.upcoming.map((appointment) => (
                  <AppointmentCard
                    key={appointment.code}
                    appointment={appointment}
                    isUpcoming
                    onCancel={openCancelDialog}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="past-appointments-title">
            <h2 id="past-appointments-title" className="h5 fw-bold mb-3">
              {ar.myAppointments.pastTitle}
            </h2>
            {data.past.length === 0 ? (
              <EmptyState
                title={ar.myAppointments.pastEmptyTitle}
                description={ar.myAppointments.pastEmptyDescription}
              />
            ) : (
              <div className="d-flex flex-column gap-3">
                {data.past.map((appointment) => (
                  <AppointmentCard
                    key={appointment.code}
                    appointment={appointment}
                    isUpcoming={false}
                    onCancel={openCancelDialog}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={ar.myAppointments.cancelConfirmTitle}
        message={ar.myAppointments.cancelConfirmMessage}
        confirmLabel={ar.myAppointments.cancelConfirmYes}
        cancelLabel={ar.myAppointments.cancelConfirmNo}
        busy={cancelling}
        error={cancelError}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={closeCancelDialog}
      />
    </div>
  );
}
