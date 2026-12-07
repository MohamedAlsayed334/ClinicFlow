import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  cancelGuestAppointment,
  isApiError,
  isUnauthorizedError,
  lookupAppointment,
} from "../api";
import type { Appointment } from "../api/types";
import { Alert, Button, Card, EmptyState, Spinner } from "../components/ui";
import { ar } from "../content/ar";
import {
  readStoredAppointment,
  removeStoredAppointment,
  toStoredAppointment,
  type StoredAppointment,
} from "../utils/bookingStorage";
import { formatCairoDateTime } from "../utils/dateTime";

type RefreshState = "loading" | "ready" | "notFound" | "failed";

export default function BookingConfirmationPage() {
  const { code } = useParams<{ code: string }>();
  const location = useLocation();
  const stateAppointment = (
    location.state as { appointment?: Appointment } | null
  )?.appointment;

  const matchedStateAppointment =
    stateAppointment && (!code || stateAppointment.code === code)
      ? stateAppointment
      : undefined;

  const [stored, setStored] = useState<StoredAppointment | null>(() =>
    matchedStateAppointment
      ? toStoredAppointment(matchedStateAppointment)
      : readStoredAppointment(code),
  );
  const [fresh, setFresh] = useState<Appointment | null>(null);
  const [refreshState, setRefreshState] = useState<RefreshState>(
    stored ? "loading" : "ready",
  );
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshCanRetry, setRefreshCanRetry] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccess, setCancelSuccess] = useState<string | null>(null);

  const storedCode = stored?.code;
  const storedPhone = stored?.patientPhone;

  const retryRefresh = useCallback(() => {
    setRefreshState("loading");
    setRefreshError(null);
    setRefreshCanRetry(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!storedCode || !storedPhone) {
      return;
    }
    let active = true;
    async function run(lookupCode: string, lookupPhone: string) {
      try {
        const response = await lookupAppointment({
          code: lookupCode,
          phone: lookupPhone,
        });
        if (!active) {
          return;
        }
        setFresh(response.appointment);
        setStored(toStoredAppointment(response.appointment));
        setRefreshState("ready");
      } catch (err) {
        if (!active) {
          return;
        }
        if (isApiError(err) && err.status === 404) {
          removeStoredAppointment(lookupCode);
          setRefreshState("notFound");
          return;
        }
        setRefreshError(isApiError(err) ? err.message : ar.errors.generic);
        setRefreshCanRetry(!isUnauthorizedError(err));
        setRefreshState("failed");
      }
    }
    void run(storedCode, storedPhone);
    return () => {
      active = false;
    };
  }, [storedCode, storedPhone, reloadKey]);

  const appointment = fresh ?? stored;
  async function handleCopyCode() {
    if (!appointment) {
      return;
    }
    try {
      await navigator.clipboard.writeText(appointment.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleConfirmCancel() {
    if (!appointment) {
      return;
    }
    setCancelling(true);
    setCancelError(null);
    try {
      const response = await cancelGuestAppointment({
        code: appointment.code,
        phone: appointment.patientPhone,
      });
      setFresh(response.appointment);
      setStored(toStoredAppointment(response.appointment));
      removeStoredAppointment(response.appointment.code);
      setConfirmingCancel(false);
      setCancelSuccess(ar.confirmation.cancelSuccessMessage);
    } catch (err) {
      setCancelError(isApiError(err) ? err.message : ar.errors.generic);
    } finally {
      setCancelling(false);
    }
  }

  if (!appointment || refreshState === "notFound") {
    const lookupPath = code
      ? `/lookup?code=${encodeURIComponent(code)}`
      : "/lookup";

    return (
      <div className="container py-5">
        <div className="cf-confirmation-wrap">
          <EmptyState
            title={ar.confirmation.missingTitle}
            description={
              refreshState === "notFound"
                ? ar.lookup.notFoundMessage
                : ar.confirmation.missingDescription
            }
            action={
              <div className="d-flex flex-wrap justify-content-center gap-2">
                <Link to={lookupPath} className="cf-btn cf-btn--primary">
                  {ar.confirmation.goToLookup}
                </Link>
                <Link to="/" className="cf-btn cf-btn--secondary">
                  {ar.common.backHome}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  if (refreshState === "loading" && !fresh) {
    return (
      <div className="container py-5 text-center">
        <Spinner />
      </div>
    );
  }

  const isConfirmed = fresh?.status === "confirmed";
  const canCancel = Boolean(fresh?.canCancel);

  return (
    <div className="container py-4 py-md-5">
      <div className="cf-confirmation-wrap">
        <Card padding="lg" className="text-center">
          <div className="d-flex flex-column align-items-center gap-3">
            {fresh ? (
              <div
                className={`cf-confirm-circle ${isConfirmed ? "" : "cf-confirm-circle--cancelled"}`}
                aria-hidden="true"
              >
                {isConfirmed ? (
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                ) : (
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 6L6 18" />
                    <path d="M6 6l12 12" />
                  </svg>
                )}
              </div>
            ) : null}

            {fresh ? (
              <div>
                <h1 className="h2 fw-bold mb-1">
                  {isConfirmed
                    ? ar.confirmation.confirmedTitle
                    : ar.confirmation.cancelledTitle}
                </h1>
                <p className="text-body-secondary mb-0">
                  {isConfirmed
                    ? ar.confirmation.confirmedSubtitle
                    : ar.confirmation.cancelledSubtitle}
                </p>
              </div>
            ) : (
              <h1 className="h2 fw-bold mb-1">
                {ar.confirmation.unverifiedTitle}
              </h1>
            )}

            {refreshState === "failed" ? (
              <Alert
                variant="danger"
                className="w-100"
                onRetry={refreshCanRetry ? retryRefresh : undefined}
              >
                {refreshError ?? ar.errors.generic}
              </Alert>
            ) : null}

            <div className="cf-code-box w-100">
              <div className="small text-body-secondary mb-1">
                {ar.confirmation.codeLabel}
              </div>
              <div className="d-flex flex-wrap align-items-center justify-content-center gap-3">
                <span className="cf-booking-code" dir="ltr">
                  {appointment.code}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopyCode()}
                >
                  {copied
                    ? ar.confirmation.copiedCode
                    : ar.confirmation.copyCode}
                </Button>
              </div>
              <p className="small text-body-secondary mt-2 mb-0">
                {ar.confirmation.keepCodeNote}
              </p>
            </div>

            {cancelSuccess ? (
              <Alert variant="success" className="w-100">
                {cancelSuccess}
              </Alert>
            ) : null}

            {cancelError ? (
              <Alert
                variant="danger"
                className="w-100"
                onClose={() => setCancelError(null)}
              >
                {cancelError}
              </Alert>
            ) : null}

            <div className="cf-details-box w-100 text-start">
              <div className="mb-3">
                <div className="small text-body-secondary">
                  {ar.confirmation.patientLabel}
                </div>
                <div className="fw-bold">
                  {appointment.patientName} ·{" "}
                  <span dir="ltr">{appointment.patientPhone}</span>
                </div>
              </div>

              <div className="mb-3">
                <div className="small text-body-secondary">
                  {ar.confirmation.doctorLabel}
                </div>
                <div className="fw-bold">
                  {appointment.doctor.nameAr} · {appointment.doctor.titleAr}
                </div>
              </div>

              <div className="mb-3">
                <div className="small text-body-secondary">
                  {ar.confirmation.dateTimeLabel}
                </div>
                <div className="fw-bold">
                  {formatCairoDateTime(appointment.startsAt)}
                </div>
              </div>

              <div className="mb-3">
                <div className="small text-body-secondary">
                  {ar.confirmation.clinicLabel}
                </div>
                <div className="fw-bold">
                  {appointment.doctor.clinicName} ·{" "}
                  {appointment.doctor.clinicAddress}
                </div>
              </div>

              <div>
                <div className="small text-body-secondary">
                  {ar.confirmation.feeLabel}
                </div>
                <div className="fw-bold">
                  {appointment.doctor.consultationFee}{" "}
                  {ar.confirmation.currency}
                </div>
              </div>
            </div>

            {isConfirmed && !canCancel ? (
              <p className="small text-body-secondary mb-0">
                {ar.confirmation.cannotCancelHint}
              </p>
            ) : null}

            {isConfirmed && canCancel && confirmingCancel ? (
              <Alert variant="warning" className="w-100">
                <div className="d-flex flex-column gap-2">
                  <div className="fw-bold">
                    {ar.confirmation.cancelConfirmPrompt}
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      loading={cancelling}
                      onClick={() => void handleConfirmCancel()}
                    >
                      {cancelling
                        ? ar.confirmation.cancellingButton
                        : ar.confirmation.cancelConfirmYes}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={cancelling}
                      onClick={() => setConfirmingCancel(false)}
                    >
                      {ar.confirmation.cancelConfirmNo}
                    </Button>
                  </div>
                </div>
              </Alert>
            ) : null}

            <div className="d-flex flex-wrap justify-content-center gap-3 w-100 pt-2">
              <Link to="/" className="cf-btn cf-btn--primary">
                {ar.common.backHome}
              </Link>
              {isConfirmed && canCancel && !confirmingCancel ? (
                <Button
                  variant="outline"
                  onClick={() => setConfirmingCancel(true)}
                >
                  {ar.confirmation.cancelButton}
                </Button>
              ) : null}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
