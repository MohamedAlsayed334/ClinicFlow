import { useState, type FormEvent } from "react";
import {
  cancelGuestAppointment,
  lookupAppointment,
  rescheduleGuestAppointment,
} from "../api/appointmentsApi";
import { fetchDoctorSlots } from "../api/publicApi";
import { ApiError } from "../api/client";
import type { AppointmentDto } from "../api/types";
import { AppointmentDetailsCard } from "../components/AppointmentDetailsCard";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormField } from "../components/FormField";
import { SearchIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { PhoneField } from "../components/PhoneField";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { normalizeBookingCode } from "../utils/appointmentFormat";
import { isValidPhone, normalizePhone } from "../utils/validation";

interface LookupFieldErrors {
  code?: string;
  phone?: string;
}

type LookupPhase = "idle" | "loading" | "not_found" | "error" | "success";

export default function LookupPage() {
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LookupFieldErrors>({});
  const [phase, setPhase] = useState<LookupPhase>("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [appointment, setAppointment] = useState<AppointmentDto | null>(null);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [slots, setSlots] = useState<
    Array<{ startsAt: string; endsAt: string }>
  >([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [newSlot, setNewSlot] = useState("");
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const validate = (): LookupFieldErrors => {
    const errors: LookupFieldErrors = {};
    if (!normalizeBookingCode(code)) {
      errors.code = ar.lookup.codeRequiredError;
    }
    if (!isValidPhone(phone)) {
      errors.phone = ar.auth.invalidPhone;
    }
    return errors;
  };

  const executeLookup = async (bookingCode: string, bookingPhone: string) => {
    setPhase("loading");
    setErrorMessage("");
    setFieldErrors({});

    try {
      const found = await lookupAppointment({
        code: bookingCode,
        phone: bookingPhone,
      });
      setAppointment(found);
      setPhase("success");
    } catch (err) {
      setAppointment(null);
      if (err instanceof ApiError) {
        if (err.status === 404 || err.code === "NOT_FOUND") {
          setPhase("not_found");
          return;
        }
        if (err.fields) {
          setFieldErrors({
            code: err.fields.code,
            phone: err.fields.phone,
          });
        }
        setErrorMessage(err.message);
        setPhase("error");
      } else {
        setErrorMessage(ar.common.unexpectedError);
        setPhase("error");
      }
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    await executeLookup(normalizeBookingCode(code), normalizePhone(phone));
  };

  const handleRetry = () => {
    const normalizedCode = normalizeBookingCode(code);
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedCode || !isValidPhone(normalizedPhone)) {
      return;
    }
    void executeLookup(normalizedCode, normalizedPhone);
  };

  const handleCancel = async (bookingCode: string, bookingPhone: string) => {
    const updated = await cancelGuestAppointment({
      code: bookingCode,
      phone: bookingPhone,
    });
    setAppointment(updated);
  };

  const openReschedule = async () => {
    if (!appointment) return;
    setRescheduleOpen(true);
    setSlotsLoading(true);
    setActionError(null);
    setNewSlot("");
    try {
      const data = await fetchDoctorSlots(appointment.doctor.id);
      setSlots(
        data.days
          .flatMap((d) =>
            d.slots.map((s) => ({ startsAt: s.startsAt, endsAt: s.startsAt })),
          )
          .filter((s) => s.startsAt !== appointment.startsAt),
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : ar.lookup.rescheduleError,
      );
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleReschedule = async () => {
    if (!appointment || !newSlot) return;
    setRescheduleBusy(true);
    setActionError(null);
    try {
      const updated = await rescheduleGuestAppointment({
        code: normalizeBookingCode(code),
        phone: normalizePhone(phone),
        startsAt: newSlot,
      });
      setAppointment(updated);
      setRescheduleOpen(false);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : ar.lookup.rescheduleError,
      );
    } finally {
      setRescheduleBusy(false);
    }
  };

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-12 col-lg-8">
              <div className="mb-4">
                <h1 className="h2 fw-bold mb-1">{ar.lookup.pageTitle}</h1>
                <p className="text-secondary mb-0">{ar.lookup.pageSubtitle}</p>
              </div>

              <Card className="mb-4">
                <form noValidate onSubmit={(event) => void handleSubmit(event)}>
                  <div className="row g-3">
                    <div className="col-12 col-md-5">
                      <FormField
                        id="lookup-code"
                        label={ar.lookup.codeLabel}
                        error={fieldErrors.code}
                      >
                        {({ id, describedBy, invalid }) => (
                          <input
                            id={id}
                            type="text"
                            dir="ltr"
                            className={`form-control cf-form-control text-uppercase ${
                              invalid ? "is-invalid" : ""
                            }`.trim()}
                            value={code}
                            placeholder={ar.lookup.codePlaceholder}
                            aria-invalid={invalid}
                            aria-describedby={describedBy}
                            onChange={(event) => setCode(event.target.value)}
                          />
                        )}
                      </FormField>
                    </div>

                    <div className="col-12 col-md-7">
                      <PhoneField
                        id="lookup-phone"
                        label={ar.lookup.phoneLabel}
                        value={phone}
                        placeholder={ar.lookup.phonePlaceholder}
                        error={fieldErrors.phone}
                        onChange={setPhone}
                      />
                    </div>
                  </div>

                  <div className="d-grid d-sm-inline-block">
                    <Button type="submit" loading={phase === "loading"}>
                      <SearchIcon size={18} />
                      <span>
                        {phase === "loading"
                          ? ar.lookup.searchingButton
                          : ar.lookup.searchButton}
                      </span>
                    </Button>
                  </div>
                </form>
              </Card>

              {phase === "idle" && (
                <EmptyState
                  title={ar.lookup.idleTitle}
                  description={ar.lookup.idleBody}
                />
              )}

              {phase === "loading" && (
                <Spinner label={ar.lookup.loadingLabel} />
              )}

              {phase === "not_found" && (
                <EmptyState
                  title={ar.lookup.notFoundTitle}
                  description={ar.lookup.notFoundBody}
                />
              )}

              {phase === "error" && (
                <ErrorState
                  title={ar.lookup.errorTitle}
                  message={errorMessage}
                  onRetry={handleRetry}
                />
              )}

              {phase === "success" && appointment && (
                <>
                  <AppointmentDetailsCard
                    appointment={appointment}
                    onCancelAppointment={handleCancel}
                  />
                  {appointment.canCancel && (
                    <Card className="mt-3">
                      {actionError && (
                        <p className="text-danger mb-2" role="alert">
                          {actionError}
                        </p>
                      )}
                      <div className="d-flex flex-wrap gap-2 align-items-center">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void openReschedule()}
                          disabled={slotsLoading || rescheduleBusy}
                        >
                          {ar.lookup.rescheduleAction}
                        </Button>
                      </div>
                      {rescheduleOpen && (
                        <div className="mt-3">
                          <label className="form-label fw-semibold">
                            {ar.lookup.rescheduleSelectSlot}
                          </label>
                          {slotsLoading ? (
                            <Spinner />
                          ) : (
                            <div className="d-flex flex-column gap-2">
                              <select
                                className="form-select cf-form-control"
                                value={newSlot}
                                onChange={(e) => setNewSlot(e.target.value)}
                              >
                                <option value="">
                                  {ar.lookup.rescheduleSelectSlot}
                                </option>
                                {slots.map((s) => (
                                  <option key={s.startsAt} value={s.startsAt}>
                                    {new Date(s.startsAt).toLocaleString(
                                      "ar-EG",
                                    )}
                                  </option>
                                ))}
                              </select>
                              <div>
                                <Button
                                  type="button"
                                  onClick={() => void handleReschedule()}
                                  disabled={!newSlot || rescheduleBusy}
                                >
                                  {rescheduleBusy
                                    ? ar.common.loading
                                    : ar.lookup.rescheduleAction}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
