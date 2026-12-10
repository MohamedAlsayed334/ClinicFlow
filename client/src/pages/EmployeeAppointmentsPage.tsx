import { useEffect, useState, type FormEvent } from "react";
import { lookupAppointment } from "../api/appointmentsApi";
import { ApiError } from "../api/client";
import {
  checkInEmployeeAppointment,
  createEmployeeAppointment,
  listEmployeeAppointments,
  markEmployeeNoShow,
  recordEmployeeCashPayment,
  rescheduleEmployeeAppointment,
} from "../api/employeeApi";
import {
  fetchDoctorById,
  fetchDoctorSlots,
  fetchDoctors,
} from "../api/publicApi";
import type { QueueAppointmentDto } from "../api/types";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import {
  EmployeeAppointmentCard,
  type EmployeeDeskAppointment,
} from "../components/EmployeeAppointmentCard";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormField } from "../components/FormField";
import { SearchIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { PhoneField } from "../components/PhoneField";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import { normalizeBookingCode } from "../utils/appointmentFormat";
import { isValidPhone, normalizePhone } from "../utils/validation";

interface LookupFieldErrors {
  code?: string;
  phone?: string;
}

type LookupPhase = "idle" | "loading" | "not_found" | "error" | "success";

interface EmployeeAppointmentsPageProps {
  standalone?: boolean;
}

interface QueueSectionProps {
  titleId: string;
  title: string;
  emptyText: string;
  items: readonly QueueAppointmentDto[];
  onCheckIn: (code: string, phone: string) => Promise<void>;
  onRecordCash: (code: string, phone: string) => Promise<void>;
  onReschedule: (appointment: EmployeeDeskAppointment) => Promise<void> | void;
  onNoShow: (code: string, phone: string) => Promise<void>;
}

function QueueSection({
  titleId,
  title,
  emptyText,
  items,
  onCheckIn,
  onRecordCash,
  onReschedule,
  onNoShow,
}: QueueSectionProps) {
  return (
    <section aria-labelledby={titleId}>
      <div className="d-flex align-items-center gap-2 mb-3">
        <h2 id={titleId} className="h4 fw-bold mb-0">
          {title}
        </h2>
        <span className="cf-badge cf-badge-neutral">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-secondary mb-0">{emptyText}</p>
      ) : (
        <div className="d-flex flex-column gap-3">
          {items.map((appointment) => (
            <EmployeeAppointmentCard
              key={appointment.id}
              appointment={appointment}
              onCheckIn={onCheckIn}
              onRecordCash={onRecordCash}
              onReschedule={onReschedule}
              onNoShow={onNoShow}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function DeskBookingForm({
  onBooked,
}: {
  onBooked: (appointment: QueueAppointmentDto) => void;
}) {
  const [open, setOpen] = useState(false);
  const [doctors, setDoctors] = useState<Array<{ id: string; nameAr: string }>>(
    [],
  );
  const [doctorId, setDoctorId] = useState("");
  const [slots, setSlots] = useState<Array<{ startsAt: string }>>([]);
  const [startsAt, setStartsAt] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || doctors.length > 0) {
      return;
    }
    let active = true;
    fetchDoctors({ pageSize: 20 })
      .then((data) => {
        if (active) {
          setDoctors(Array.isArray(data?.items) ? data.items : []);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, doctors.length]);

  const selectDoctor = async (nextDoctorId: string) => {
    setDoctorId(nextDoctorId);
    setSlots([]);
    setStartsAt("");
    if (!nextDoctorId) {
      return;
    }
    setLoadingSlots(true);
    try {
      const data = await fetchDoctorSlots(nextDoctorId);
      setSlots(
        Array.isArray(data?.days)
          ? data.days.flatMap((day) => day.slots ?? [])
          : [],
      );
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const name = patientName.trim();
    if (!doctorId) {
      errors.doctorId = ar.employeeDesk.bookingSelectDoctorFirst;
    }
    if (!startsAt) {
      errors.startsAt = ar.employeeDesk.bookingSlotRequired;
    }
    if (name.length < 3 || name.length > 60) {
      errors.patientName = ar.employeeDesk.bookingInvalidName;
    }
    if (!isValidPhone(patientPhone)) {
      errors.patientPhone = ar.employeeDesk.bookingInvalidPhone;
    }
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const appointment = await createEmployeeAppointment({
        doctorId,
        startsAt,
        patientName: name,
        patientPhone: normalizePhone(patientPhone),
        paymentMethod: "cash",
      });
      onBooked(appointment);
      setDoctorId("");
      setStartsAt("");
      setPatientName("");
      setPatientPhone("");
      setFieldErrors({});
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields ?? {});
        setError(err.message);
      } else {
        setError(ar.common.unexpectedError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mb-4">
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
        <div>
          <h2 className="h5 fw-bold mb-1">{ar.employeeDesk.bookingTitle}</h2>
          <p className="text-secondary small mb-0">
            {ar.employeeDesk.bookingSubtitle}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen((previous) => !previous)}
        >
          {open ? ar.common.close : ar.employeeDesk.bookingOpenButton}
        </Button>
      </div>

      {error && (
        <Alert variant="danger" className="mb-3">
          {error}
        </Alert>
      )}

      {open && (
        <form noValidate onSubmit={(event) => void handleSubmit(event)}>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <FormField
                id="desk-booking-doctor"
                label={ar.employeeDesk.bookingDoctorLabel}
                error={fieldErrors.doctorId}
              >
                {({ id, describedBy, invalid }) => (
                  <select
                    id={id}
                    className={`form-select cf-form-control ${
                      invalid ? "is-invalid" : ""
                    }`.trim()}
                    value={doctorId}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    onChange={(event) => void selectDoctor(event.target.value)}
                  >
                    <option value="">{ar.admin.choosePlaceholder}</option>
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.nameAr}
                      </option>
                    ))}
                  </select>
                )}
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <FormField
                id="desk-booking-slot"
                label={ar.employeeDesk.bookingSlotLabel}
                error={fieldErrors.startsAt}
              >
                {({ id, describedBy, invalid }) => (
                  <select
                    id={id}
                    className={`form-select cf-form-control ${
                      invalid ? "is-invalid" : ""
                    }`.trim()}
                    value={startsAt}
                    disabled={!doctorId || loadingSlots}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    onChange={(event) => setStartsAt(event.target.value)}
                  >
                    <option value="">
                      {loadingSlots
                        ? ar.common.loading
                        : ar.employeeDesk.bookingSlotLabel}
                    </option>
                    {slots.map((slot) => (
                      <option key={slot.startsAt} value={slot.startsAt}>
                        {new Date(slot.startsAt).toLocaleString("ar-EG")}
                      </option>
                    ))}
                  </select>
                )}
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <FormField
                id="desk-booking-name"
                label={ar.employeeDesk.bookingPatientNameLabel}
                error={fieldErrors.patientName}
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    type="text"
                    className={`form-control cf-form-control ${
                      invalid ? "is-invalid" : ""
                    }`.trim()}
                    value={patientName}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    onChange={(event) => setPatientName(event.target.value)}
                  />
                )}
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <PhoneField
                id="desk-booking-phone"
                label={ar.employeeDesk.bookingPatientPhoneLabel}
                value={patientPhone}
                placeholder={ar.lookup.phonePlaceholder}
                error={fieldErrors.patientPhone}
                onChange={setPatientPhone}
              />
            </div>
          </div>

          <div className="mt-3">
            <Button type="submit" loading={submitting}>
              {submitting
                ? ar.employeeDesk.bookingSubmitting
                : ar.employeeDesk.bookingSubmit}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export default function EmployeeAppointmentsPage({
  standalone = true,
}: EmployeeAppointmentsPageProps) {
  const { data, loading, error, retry } = useAsyncQuery(
    "employee-appointments",
    listEmployeeAppointments,
  );
  const [updatedItems, setUpdatedItems] = useState<
    Record<string, QueueAppointmentDto>
  >({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LookupFieldErrors>({});
  const [lookupPhase, setLookupPhase] = useState<LookupPhase>("idle");
  const [lookupError, setLookupError] = useState("");
  const [lookupResult, setLookupResult] =
    useState<EmployeeDeskAppointment | null>(null);

  const today = (data?.today ?? []).map(
    (item) => updatedItems[item.code] ?? item,
  );
  const upcoming = (data?.upcoming ?? []).map(
    (item) => updatedItems[item.code] ?? item,
  );
  const allQueueItems = [...today, ...upcoming];

  const applyUpdate = (updated: QueueAppointmentDto, message: string) => {
    setUpdatedItems((prev) => ({ ...prev, [updated.code]: updated }));
    setLookupResult((prev) =>
      prev && prev.code === updated.code ? updated : prev,
    );
    setSuccessMessage(message);
  };

  const handleCheckIn = async (bookingCode: string, bookingPhone: string) => {
    const updated = await checkInEmployeeAppointment(bookingCode, bookingPhone);
    applyUpdate(updated, ar.employeeDesk.actionSuccessCheckIn);
  };

  const handleRecordCash = async (
    bookingCode: string,
    bookingPhone: string,
  ) => {
    const result = await recordEmployeeCashPayment(bookingCode, bookingPhone);
    applyUpdate(result.appointment, ar.employeeDesk.actionSuccessCash);
  };

  const handleNoShow = async (bookingCode: string, bookingPhone: string) => {
    const updated = await markEmployeeNoShow(bookingCode, bookingPhone);
    applyUpdate(updated, ar.employeeDesk.actionSuccessNoShow);
  };

  const [rescheduleTarget, setRescheduleTarget] =
    useState<EmployeeDeskAppointment | null>(null);
  const [rescheduleSlots, setRescheduleSlots] = useState<
    Array<{ startsAt: string; endsAt: string }>
  >([]);
  const [rescheduleSlot, setRescheduleSlot] = useState("");
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const openReschedule = async (appointment: EmployeeDeskAppointment) => {
    setRescheduleTarget(appointment);
    setRescheduleSlot("");
    setRescheduleError(null);
    setRescheduleLoading(true);
    try {
      const data = await fetchDoctorSlots(appointment.doctor.id);
      setRescheduleSlots(
        data.days
          .flatMap((d) =>
            d.slots.map((s) => ({ startsAt: s.startsAt, endsAt: s.startsAt })),
          )
          .filter((s) => s.startsAt !== appointment.startsAt),
      );
    } catch (err) {
      setRescheduleError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setRescheduleLoading(false);
    }
  };

  const submitReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlot) return;
    setRescheduleBusy(true);
    setRescheduleError(null);
    try {
      const updated = await rescheduleEmployeeAppointment(
        rescheduleTarget.code,
        rescheduleTarget.patientPhone,
        rescheduleSlot,
      );
      applyUpdate(updated, ar.employeeDesk.actionSuccessReschedule);
      setRescheduleTarget(null);
    } catch (err) {
      setRescheduleError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setRescheduleBusy(false);
    }
  };

  const validateLookup = (): LookupFieldErrors => {
    const errors: LookupFieldErrors = {};
    if (!normalizeBookingCode(code)) {
      errors.code = ar.lookup.codeRequiredError;
    }
    if (!isValidPhone(phone)) {
      errors.phone = ar.auth.invalidPhone;
    }
    return errors;
  };

  const handleLookupSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateLookup();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const normalizedCode = normalizeBookingCode(code);
    const normalizedPhone = normalizePhone(phone);

    setLookupPhase("loading");
    setLookupError("");
    setFieldErrors({});
    setSuccessMessage(null);

    try {
      const found = await lookupAppointment({
        code: normalizedCode,
        phone: normalizedPhone,
      });

      const queueMatch = allQueueItems.find((item) => item.code === found.code);
      if (queueMatch) {
        setLookupResult(queueMatch);
        setLookupPhase("success");
        return;
      }

      let consultationFee: number | undefined;
      try {
        const doctor = await fetchDoctorById(found.doctor.id);
        consultationFee = doctor.consultationFee;
      } catch {
        consultationFee = undefined;
      }

      setLookupResult({
        ...found,
        doctor: {
          ...found.doctor,
          consultationFee,
        },
      });
      setLookupPhase("success");
    } catch (err) {
      setLookupResult(null);
      if (err instanceof ApiError) {
        if (err.status === 404 || err.code === "NOT_FOUND") {
          setLookupPhase("not_found");
          return;
        }
        if (err.fields) {
          setFieldErrors({
            code: err.fields.code,
            phone: err.fields.phone,
          });
        }
        setLookupError(err.message);
        setLookupPhase("error");
      } else {
        setLookupError(ar.common.unexpectedError);
        setLookupPhase("error");
      }
    }
  };

  const clearLookup = () => {
    setLookupPhase("idle");
    setLookupResult(null);
    setLookupError("");
    setFieldErrors({});
  };

  const isQueueEmpty = today.length === 0 && upcoming.length === 0;

  const page = (
    <section className="py-4 py-md-5">
      <div className="container">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-4">
          <div>
            <h1 className="h2 fw-bold mb-1">{ar.employeeDesk.pageTitle}</h1>
            <p className="text-secondary mb-0">
              {ar.employeeDesk.pageSubtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => {
              setUpdatedItems({});
              setSuccessMessage(null);
              retry();
            }}
          >
            {ar.employeeDesk.refreshButton}
          </Button>
        </div>

        {successMessage && (
          <Alert variant="success" className="mb-4">
            {successMessage}
          </Alert>
        )}
        {rescheduleTarget && (
          <Card className="mb-4">
            <h2 className="h5 fw-bold mb-2">
              {ar.employeeDesk.actionReschedule}
            </h2>
            <p className="text-secondary small mb-2">
              {rescheduleTarget.code} — {rescheduleTarget.patientName}
            </p>
            {rescheduleError && (
              <p className="text-danger" role="alert">
                {rescheduleError}
              </p>
            )}
            {rescheduleLoading ? (
              <Spinner />
            ) : (
              <div className="d-flex flex-column gap-2">
                <select
                  className="form-select cf-form-control"
                  value={rescheduleSlot}
                  onChange={(e) => setRescheduleSlot(e.target.value)}
                >
                  <option value="">{ar.lookup.rescheduleSelectSlot}</option>
                  {rescheduleSlots.map((s) => (
                    <option key={s.startsAt} value={s.startsAt}>
                      {new Date(s.startsAt).toLocaleString("ar-EG")}
                    </option>
                  ))}
                </select>
                <div className="d-flex gap-2">
                  <Button
                    type="button"
                    onClick={() => void submitReschedule()}
                    disabled={!rescheduleSlot || rescheduleBusy}
                  >
                    {rescheduleBusy
                      ? ar.common.loading
                      : ar.employeeDesk.actionReschedule}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setRescheduleTarget(null)}
                  >
                    {ar.common.close}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}

        <DeskBookingForm
          onBooked={(appointment) => {
            applyUpdate(appointment, ar.employeeDesk.bookingSuccess);
            retry();
          }}
        />

        <Card className="mb-4">
          <h2 className="h5 fw-bold mb-1">{ar.employeeDesk.lookupTitle}</h2>
          <p className="text-secondary small mb-3">
            {ar.employeeDesk.lookupSubtitle}
          </p>

          <form noValidate onSubmit={(event) => void handleLookupSubmit(event)}>
            <div className="row g-3">
              <div className="col-12 col-md-5">
                <FormField
                  id="employee-lookup-code"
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
                  id="employee-lookup-phone"
                  label={ar.lookup.phoneLabel}
                  value={phone}
                  placeholder={ar.lookup.phonePlaceholder}
                  error={fieldErrors.phone}
                  onChange={setPhone}
                />
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="primary"
                loading={lookupPhase === "loading"}
              >
                <SearchIcon size={18} />
                <span>
                  {lookupPhase === "loading"
                    ? ar.employeeDesk.lookupSubmitting
                    : ar.employeeDesk.lookupSubmit}
                </span>
              </Button>
              {lookupPhase !== "idle" && (
                <Button type="button" variant="outline" onClick={clearLookup}>
                  {ar.employeeDesk.lookupClear}
                </Button>
              )}
            </div>
          </form>

          {lookupPhase === "not_found" && (
            <Alert
              variant="warning"
              title={ar.employeeDesk.lookupNotFoundTitle}
              className="mt-3"
            >
              {ar.employeeDesk.lookupNotFoundBody}
            </Alert>
          )}

          {lookupPhase === "error" && (
            <Alert
              variant="danger"
              title={ar.employeeDesk.lookupErrorTitle}
              className="mt-3"
            >
              {lookupError}
            </Alert>
          )}

          {lookupPhase === "success" && lookupResult && (
            <div className="mt-4">
              <EmployeeAppointmentCard
                appointment={lookupResult}
                highlightBadge={ar.employeeDesk.lookupResultBadge}
                onCheckIn={handleCheckIn}
                onRecordCash={handleRecordCash}
                onReschedule={(a) => void openReschedule(a)}
                onNoShow={handleNoShow}
              />
            </div>
          )}
        </Card>

        {loading && !data && <Spinner label={ar.employeeDesk.loadingLabel} />}

        {error && !data && (
          <ErrorState
            title={ar.employeeDesk.errorTitle}
            message={error.message}
            onRetry={retry}
          />
        )}

        {data && isQueueEmpty && (
          <EmptyState
            title={ar.employeeDesk.emptyTitle}
            description={ar.employeeDesk.emptyBody}
          />
        )}

        {data && !isQueueEmpty && (
          <div className="d-flex flex-column gap-5">
            <QueueSection
              titleId="employee-today-title"
              title={ar.employeeDesk.todayTitle}
              emptyText={ar.employeeDesk.noTodayItems}
              items={today}
              onCheckIn={handleCheckIn}
              onRecordCash={handleRecordCash}
              onReschedule={(a) => void openReschedule(a)}
              onNoShow={handleNoShow}
            />
            <QueueSection
              titleId="employee-upcoming-title"
              title={ar.employeeDesk.upcomingTitle}
              emptyText={ar.employeeDesk.noUpcomingItems}
              items={upcoming}
              onCheckIn={handleCheckIn}
              onRecordCash={handleRecordCash}
              onReschedule={(a) => void openReschedule(a)}
              onNoShow={handleNoShow}
            />
          </div>
        )}
      </div>
    </section>
  );

  return standalone ? <Layout>{page}</Layout> : page;
}
