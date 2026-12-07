import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  cancelGuestAppointment,
  isApiError,
  isNetworkError,
  lookupAppointment,
} from "../api";
import type { Appointment } from "../api/types";
import { Alert, Button, Card, Chip, FormField } from "../components/ui";
import { ar } from "../content/ar";
import { formatCairoDateTime } from "../utils/dateTime";
import { isValidPhone, normalizePhone } from "../utils/validation";

interface LookupFieldErrors {
  code?: string;
  phone?: string;
}

export default function LookupPage() {
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState(() => searchParams.get("code") ?? "");
  const [phone, setPhone] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LookupFieldErrors>({});

  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupIsNetworkError, setLookupIsNetworkError] = useState(false);
  const [appointment, setAppointment] = useState<Appointment | null>(null);

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelIsNetworkError, setCancelIsNetworkError] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState<string | null>(null);

  function validate(): LookupFieldErrors {
    const errors: LookupFieldErrors = {};
    if (code.trim().length === 0) {
      errors.code = ar.validation.invalidBookingCode;
    }
    if (!isValidPhone(phone)) {
      errors.phone = ar.validation.invalidPhone;
    }
    return errors;
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runSearch();
  }

  async function runSearch() {
    setLookupError(null);
    setLookupIsNetworkError(false);
    setCancelError(null);
    setCancelSuccess(null);
    setConfirmingCancel(false);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSearching(true);
    setAppointment(null);

    try {
      const response = await lookupAppointment({
        code: code.trim().toUpperCase(),
        phone: normalizePhone(phone),
      });
      setAppointment(response.appointment);
    } catch (err) {
      if (isApiError(err)) {
        setLookupIsNetworkError(isNetworkError(err));
        if (err.fields?.code || err.fields?.phone) {
          setFieldErrors({ code: err.fields.code, phone: err.fields.phone });
        }
        setLookupError(
          err.status === 404 ? ar.lookup.notFoundMessage : err.message,
        );
      } else {
        setLookupError(ar.errors.generic);
      }
    } finally {
      setSearching(false);
    }
  }

  async function handleConfirmCancel() {
    if (!appointment) {
      return;
    }
    setCancelling(true);
    setCancelError(null);
    setCancelIsNetworkError(false);
    try {
      const response = await cancelGuestAppointment({
        code: appointment.code,
        phone: appointment.patientPhone,
      });
      setAppointment(response.appointment);
      setConfirmingCancel(false);
      setCancelSuccess(ar.confirmation.cancelSuccessMessage);
    } catch (err) {
      setCancelIsNetworkError(isNetworkError(err));
      if (isApiError(err) && (err.fields?.code || err.fields?.phone)) {
        setFieldErrors({ code: err.fields.code, phone: err.fields.phone });
      }
      setCancelError(isApiError(err) ? err.message : ar.errors.generic);
    } finally {
      setCancelling(false);
    }
  }

  const isConfirmed = appointment?.status === "confirmed";

  return (
    <div className="container py-4 py-md-5">
      <div className="cf-confirmation-wrap">
        <div className="mb-4">
          <h1 className="h2 fw-bold mb-2">{ar.lookup.title}</h1>
          <p className="text-body-secondary mb-0">{ar.lookup.subtitle}</p>
        </div>

        <Card padding="lg" className="mb-4">
          <form onSubmit={(event) => void handleSearch(event)} noValidate>
            <div className="row g-3">
              <div className="col-12 col-md-6">
                <FormField
                  id="lookup-code"
                  label={ar.lookup.codeLabel}
                  required
                  error={fieldErrors.code}
                >
                  <input
                    id="lookup-code"
                    type="text"
                    dir="ltr"
                    className={`form-control text-uppercase ${fieldErrors.code ? "is-invalid" : ""}`}
                    placeholder={ar.lookup.codePlaceholder}
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value);
                      if (fieldErrors.code) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          code: undefined,
                        }));
                      }
                    }}
                  />
                </FormField>
              </div>
              <div className="col-12 col-md-6">
                <FormField
                  id="lookup-phone"
                  label={ar.lookup.phoneLabel}
                  required
                  error={fieldErrors.phone}
                >
                  <input
                    id="lookup-phone"
                    type="tel"
                    inputMode="tel"
                    className={`form-control ${fieldErrors.phone ? "is-invalid" : ""}`}
                    placeholder={ar.lookup.phonePlaceholder}
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          phone: undefined,
                        }));
                      }
                    }}
                  />
                </FormField>
              </div>
              <div className="col-12 d-grid d-md-flex justify-content-md-end">
                <Button type="submit" variant="primary" loading={searching}>
                  {searching
                    ? ar.lookup.searchingButton
                    : ar.lookup.searchButton}
                </Button>
              </div>
            </div>
          </form>
        </Card>

        {lookupError ? (
          <Alert
            variant="danger"
            className="mb-4"
            onClose={() => setLookupError(null)}
            onRetry={lookupIsNetworkError ? () => void runSearch() : undefined}
          >
            {lookupError}
          </Alert>
        ) : null}

        {appointment ? (
          <Card padding="lg">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <span className="small text-body-secondary">
                  {ar.confirmation.codeLabel}:
                </span>
                <span className="fw-bold" dir="ltr">
                  {appointment.code}
                </span>
              </div>
              <Chip as="span" selected={isConfirmed}>
                {isConfirmed
                  ? ar.lookup.statusConfirmed
                  : ar.lookup.statusCancelled}
              </Chip>
            </div>

            {cancelSuccess ? (
              <Alert variant="success" className="mb-3">
                {cancelSuccess}
              </Alert>
            ) : null}

            {cancelError ? (
              <Alert
                variant="danger"
                className="mb-3"
                onClose={() => setCancelError(null)}
                onRetry={
                  cancelIsNetworkError
                    ? () => void handleConfirmCancel()
                    : undefined
                }
              >
                {cancelError}
              </Alert>
            ) : null}

            <div className="cf-details-box mb-3">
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

            {isConfirmed && !appointment.canCancel ? (
              <p className="small text-body-secondary mb-0">
                {ar.confirmation.cannotCancelHint}
              </p>
            ) : null}

            {isConfirmed && appointment.canCancel && confirmingCancel ? (
              <Alert variant="warning">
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

            {isConfirmed && appointment.canCancel && !confirmingCancel ? (
              <div className="d-flex justify-content-end">
                <Button
                  variant="outline"
                  onClick={() => setConfirmingCancel(true)}
                >
                  {ar.confirmation.cancelButton}
                </Button>
              </div>
            ) : null}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
