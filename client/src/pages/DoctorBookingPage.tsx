import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createAppointment,
  fetchDoctorById,
  fetchDoctorSlots,
  isApiError,
  isNetworkError,
} from "../api";
import type { DaySlots, DoctorDetail } from "../api/types";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  FormField,
  Spinner,
} from "../components/ui";
import { ar } from "../content/ar";
import { useAuth } from "../hooks/useAuth";
import { formatCairoDateTime, formatCairoTime } from "../utils/dateTime";
import {
  isValidName,
  isValidPhone,
  normalizeName,
  normalizePhone,
} from "../utils/validation";

const BOOKING_STORAGE_PREFIX = "clinicflow_booking_";

interface FieldErrors {
  patientName?: string;
  patientPhone?: string;
}

export default function DoctorBookingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [doctor, setDoctor] = useState<DoctorDetail | null>(null);
  const [days, setDays] = useState<DaySlots[]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [notFound, setNotFound] = useState(!id);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedStartsAt, setSelectedStartsAt] = useState<string | null>(null);

  const [patientName, setPatientName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [patientPhone, setPatientPhone] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitIsNetworkError, setSubmitIsNetworkError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const effectivePatientName = nameTouched
    ? patientName
    : patientName || user?.name || "";

  const retryLoad = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setNotFound(false);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!id) {
      return;
    }

    let active = true;
    async function run() {
      try {
        const [doctorData, slotsData] = await Promise.all([
          fetchDoctorById(id as string),
          fetchDoctorSlots(id as string),
        ]);
        if (!active) {
          return;
        }
        setDoctor(doctorData);
        setDays(slotsData.days);
        setLoadError(null);
        setNotFound(false);
        setSelectedDate((prev) => {
          if (prev && slotsData.days.some((d) => d.date === prev)) {
            return prev;
          }
          return slotsData.days[0]?.date ?? "";
        });
      } catch (err) {
        if (!active) {
          return;
        }
        if (isApiError(err) && err.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(isApiError(err) ? err.message : ar.errors.generic);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void run();
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const refreshSlotsOnly = useCallback(async () => {
    if (!id) {
      return;
    }
    try {
      const slotsData = await fetchDoctorSlots(id);
      setDays(slotsData.days);
      setSelectedDate((prev) => {
        if (prev && slotsData.days.some((d) => d.date === prev)) {
          return prev;
        }
        return slotsData.days[0]?.date ?? "";
      });
    } catch {
      setDays((prev) => prev);
    }
  }, [id]);

  const activeDay = useMemo(
    () => days.find((d) => d.date === selectedDate) ?? days[0] ?? null,
    [days, selectedDate],
  );

  function handleSelectDay(date: string) {
    setSelectedDate(date);
    setSelectedStartsAt(null);
    setSubmitError(null);
  }

  function handleSelectTime(startsAt: string) {
    setSelectedStartsAt(startsAt);
    setSubmitError(null);
  }

  function validateForm(): FieldErrors {
    const errors: FieldErrors = {};
    if (!isValidName(effectivePatientName)) {
      errors.patientName = ar.validation.invalidName;
    }
    if (!isValidPhone(patientPhone)) {
      errors.patientPhone = ar.validation.invalidPhone;
    }
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitBooking();
  }

  async function submitBooking() {
    setSubmitError(null);
    setSubmitIsNetworkError(false);

    if (!doctor || !selectedStartsAt) {
      return;
    }

    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const response = await createAppointment({
        doctorId: doctor.id,
        startsAt: selectedStartsAt,
        patientName: normalizeName(effectivePatientName),
        patientPhone: normalizePhone(patientPhone),
      });

      try {
        sessionStorage.setItem(
          `${BOOKING_STORAGE_PREFIX}${response.appointment.code}`,
          JSON.stringify(response.appointment),
        );
      } catch {
        setSubmitError(null);
      }

      navigate(`/booking/${response.appointment.code}`, {
        state: { appointment: response.appointment },
      });
    } catch (err) {
      if (isApiError(err)) {
        if (err.code === "SLOT_TAKEN") {
          setSubmitError(ar.errors.slotTaken);
          setSelectedStartsAt(null);
          await refreshSlotsOnly();
          return;
        }
        if (err.fields) {
          setFieldErrors({
            patientName: err.fields.patientName,
            patientPhone: err.fields.patientPhone,
          });
        }
        setSubmitError(err.message);
        setSubmitIsNetworkError(isNetworkError(err));
      } else {
        setSubmitError(ar.errors.generic);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <Spinner />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="container py-5">
        <EmptyState
          title={ar.booking.notFoundTitle}
          description={ar.booking.notFoundMessage}
          action={
            <Link to="/doctors" className="cf-btn cf-btn--primary">
              {ar.nav.doctors}
            </Link>
          }
        />
      </div>
    );
  }

  if (loadError || !doctor) {
    return (
      <div className="container py-5">
        <ErrorState
          message={loadError ?? ar.errors.generic}
          onRetry={retryLoad}
        />
      </div>
    );
  }

  return (
    <div className="container py-4 py-md-5">
      <div className="cf-booking-stack">
        <Card padding="lg">
          <div className="d-flex flex-column flex-md-row align-items-start justify-content-between gap-3">
            <div className="d-flex align-items-start gap-3">
              <Avatar name={doctor.nameAr} size="lg" />
              <div>
                <h1 className="h3 fw-bold mb-1">{doctor.nameAr}</h1>
                <p className="text-body-secondary mb-2">
                  {doctor.titleAr} · {ar.booking.experiencePrefix}{" "}
                  {doctor.yearsOfExperience} {ar.booking.yearsSuffix} ·{" "}
                  <span className="cf-star" aria-hidden="true">
                    ★
                  </span>{" "}
                  <span className="fw-bold text-dark">{doctor.rating}</span> ·{" "}
                  {doctor.reviewCount} {ar.doctors.reviewWord}
                </p>
                <p className="text-body-secondary small mb-1">
                  {doctor.clinicName} · {doctor.clinicAddress} ·{" "}
                  {doctor.area.nameAr}
                </p>
                <p className="text-body-secondary small mb-0">
                  {doctor.workingHoursLabel}
                </p>
              </div>
            </div>
            <div>
              <Chip as="span">
                {ar.booking.feePrefix} {doctor.consultationFee}{" "}
                {ar.booking.currency}
              </Chip>
            </div>
          </div>
        </Card>

        <Card padding="lg">
          <h2 className="h5 fw-bold mb-3">{ar.booking.chooseDayTitle}</h2>

          {days.length === 0 ? (
            <EmptyState
              title={ar.booking.noSlotsTitle}
              description={ar.booking.noSlotsDescription}
            />
          ) : (
            <div className="d-flex flex-column gap-4">
              <div>
                <p className="text-body-secondary small mb-2">
                  {ar.booking.availableDaysLabel}
                </p>
                <div className="cf-chip-row">
                  {days.map((day) => (
                    <Chip
                      key={day.date}
                      selected={activeDay?.date === day.date}
                      onClick={() => handleSelectDay(day.date)}
                    >
                      {day.label}
                    </Chip>
                  ))}
                </div>
              </div>

              {activeDay ? (
                <div>
                  <p className="fw-semibold small mb-2">
                    {ar.booking.availableTimesLabel}
                  </p>
                  <div className="cf-chip-row">
                    {activeDay.slots.map((slot) => (
                      <Chip
                        key={slot.startsAt}
                        selected={selectedStartsAt === slot.startsAt}
                        onClick={() => handleSelectTime(slot.startsAt)}
                      >
                        {formatCairoTime(slot.startsAt)}
                      </Chip>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </Card>

        <form onSubmit={(event) => void handleSubmit(event)} noValidate>
          <div className="cf-booking-stack">
            <Card padding="lg">
              <h2 className="h5 fw-bold mb-3">{ar.booking.patientFormTitle}</h2>
              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <FormField
                    id="patient-name"
                    label={ar.booking.patientNameLabel}
                    required
                    error={fieldErrors.patientName}
                  >
                    <input
                      id="patient-name"
                      type="text"
                      className={`form-control ${fieldErrors.patientName ? "is-invalid" : ""}`}
                      placeholder={ar.booking.patientNamePlaceholder}
                      value={effectivePatientName}
                      onChange={(event) => {
                        setNameTouched(true);
                        setPatientName(event.target.value);
                        if (fieldErrors.patientName) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            patientName: undefined,
                          }));
                        }
                      }}
                    />
                  </FormField>
                </div>
                <div className="col-12 col-md-6">
                  <FormField
                    id="patient-phone"
                    label={ar.booking.patientPhoneLabel}
                    required
                    error={fieldErrors.patientPhone}
                  >
                    <input
                      id="patient-phone"
                      type="tel"
                      inputMode="tel"
                      className={`form-control ${fieldErrors.patientPhone ? "is-invalid" : ""}`}
                      placeholder={ar.booking.patientPhonePlaceholder}
                      value={patientPhone}
                      onChange={(event) => {
                        setPatientPhone(event.target.value);
                        if (fieldErrors.patientPhone) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            patientPhone: undefined,
                          }));
                        }
                      }}
                    />
                  </FormField>
                </div>
              </div>
            </Card>

            <Card padding="lg" className="cf-summary-card">
              <h2 className="h5 fw-bold mb-3">{ar.booking.summaryTitle}</h2>
              <div className="d-flex flex-column gap-2">
                <div className="d-flex justify-content-between gap-2 flex-wrap">
                  <span className="text-body-secondary">
                    {ar.booking.summaryDoctorLabel}
                  </span>
                  <span className="fw-semibold">
                    {doctor.nameAr} · {doctor.specialty.nameAr}
                  </span>
                </div>
                <div className="d-flex justify-content-between gap-2 flex-wrap">
                  <span className="text-body-secondary">
                    {ar.booking.summarySlotLabel}
                  </span>
                  <span className="fw-semibold">
                    {selectedStartsAt
                      ? formatCairoDateTime(selectedStartsAt)
                      : ar.booking.summarySlotUnselected}
                  </span>
                </div>
                <div className="d-flex justify-content-between gap-2 flex-wrap">
                  <span className="text-body-secondary">
                    {ar.booking.summaryClinicLabel}
                  </span>
                  <span className="fw-semibold">
                    {doctor.clinicName} · {doctor.clinicAddress}
                  </span>
                </div>
                <hr className="my-2" />
                <div className="d-flex justify-content-between gap-2 flex-wrap">
                  <span className="fw-bold text-primary">
                    {ar.booking.summaryTotalLabel}
                  </span>
                  <span className="fw-bold text-primary">
                    {doctor.consultationFee} {ar.booking.currency}
                  </span>
                </div>
              </div>
            </Card>

            {submitError ? (
              <Alert
                variant="danger"
                onClose={() => setSubmitError(null)}
                onRetry={
                  submitIsNetworkError && selectedStartsAt
                    ? () => void submitBooking()
                    : undefined
                }
              >
                {submitError}
              </Alert>
            ) : null}

            <div className="d-grid d-md-flex justify-content-md-end">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={!selectedStartsAt || submitting}
                loading={submitting}
              >
                {submitting
                  ? ar.booking.submittingButton
                  : ar.booking.confirmButton}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
