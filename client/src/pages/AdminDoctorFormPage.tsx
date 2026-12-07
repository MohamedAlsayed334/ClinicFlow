import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createAdminDoctor,
  fetchMetadata,
  findAdminDoctorById,
  isApiError,
  isUnauthorizedError,
  updateAdminDoctor,
} from "../api";
import type {
  AdminDoctor,
  CreateAdminDoctorInput,
  MetadataResponse,
  UpdateAdminDoctorInput,
  WeeklyScheduleEntry,
} from "../api/types";
import { AdminPageHeader, ScheduleEditor } from "../components/admin";
import { AreaPinIcon, DoctorsIcon } from "../components/admin/AdminIcons";
import {
  Alert,
  Button,
  Card,
  ErrorState,
  FormField,
  Spinner,
  StatusPill,
} from "../components/ui";
import { ar } from "../content/ar";
import { validateSchedule } from "../utils/schedule";

interface DoctorFormValues {
  nameAr: string;
  titleAr: string;
  specialty: string;
  area: string;
  yearsOfExperience: string;
  rating: string;
  reviewCount: string;
  consultationFee: string;
  clinicName: string;
  clinicAddress: string;
  isActive: boolean;
}

interface DoctorFieldErrors {
  nameAr?: string;
  titleAr?: string;
  specialty?: string;
  area?: string;
  yearsOfExperience?: string;
  rating?: string;
  reviewCount?: string;
  consultationFee?: string;
  clinicName?: string;
  clinicAddress?: string;
  isActive?: string;
}

const DOCTOR_FIELD_KEYS: ReadonlyArray<keyof DoctorFieldErrors> = [
  "nameAr",
  "titleAr",
  "specialty",
  "area",
  "yearsOfExperience",
  "rating",
  "reviewCount",
  "consultationFee",
  "clinicName",
  "clinicAddress",
  "isActive",
];

function createEmptyValues(): DoctorFormValues {
  return {
    nameAr: "",
    titleAr: "",
    specialty: "",
    area: "",
    yearsOfExperience: "",
    rating: "",
    reviewCount: "",
    consultationFee: "",
    clinicName: "",
    clinicAddress: "",
    isActive: true,
  };
}

function valuesFromDoctor(doctor: AdminDoctor): DoctorFormValues {
  return {
    nameAr: doctor.nameAr,
    titleAr: doctor.titleAr,
    specialty: doctor.specialty.id,
    area: doctor.area.id,
    yearsOfExperience: String(doctor.yearsOfExperience),
    rating: String(doctor.rating),
    reviewCount: String(doctor.reviewCount),
    consultationFee: String(doctor.consultationFee),
    clinicName: doctor.clinicName,
    clinicAddress: doctor.clinicAddress,
    isActive: doctor.isActive,
  };
}

function validateValues(values: DoctorFormValues): DoctorFieldErrors {
  const errors: DoctorFieldErrors = {};

  if (!values.nameAr.trim()) {
    errors.nameAr = ar.admin.doctorForm.requiredField;
  }
  if (!values.titleAr.trim()) {
    errors.titleAr = ar.admin.doctorForm.requiredField;
  }
  if (!values.specialty) {
    errors.specialty = ar.admin.doctorForm.requiredField;
  }
  if (!values.area) {
    errors.area = ar.admin.doctorForm.requiredField;
  }

  const yearsOfExperience = Number(values.yearsOfExperience);
  if (
    !values.yearsOfExperience.trim() ||
    !Number.isInteger(yearsOfExperience) ||
    yearsOfExperience < 0
  ) {
    errors.yearsOfExperience = ar.admin.doctorForm.invalidYears;
  }

  const trimmedRating = values.rating.trim();
  const rating = Number(trimmedRating);
  if (
    !trimmedRating ||
    !/^\d+(\.\d)?$/.test(trimmedRating) ||
    !Number.isFinite(rating) ||
    rating < 0 ||
    rating > 5
  ) {
    errors.rating = ar.admin.doctorForm.invalidRating;
  }

  const reviewCount = Number(values.reviewCount);
  if (
    !values.reviewCount.trim() ||
    !Number.isInteger(reviewCount) ||
    reviewCount < 0
  ) {
    errors.reviewCount = ar.admin.doctorForm.invalidReviewCount;
  }

  const consultationFee = Number(values.consultationFee);
  if (
    !values.consultationFee.trim() ||
    !Number.isFinite(consultationFee) ||
    consultationFee < 0
  ) {
    errors.consultationFee = ar.admin.doctorForm.invalidFee;
  }

  if (!values.clinicName.trim()) {
    errors.clinicName = ar.admin.doctorForm.requiredField;
  }
  if (!values.clinicAddress.trim()) {
    errors.clinicAddress = ar.admin.doctorForm.requiredField;
  }

  return errors;
}

export default function AdminDoctorFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [metadata, setMetadata] = useState<MetadataResponse | null>(null);
  const [values, setValues] = useState<DoctorFormValues>(createEmptyValues);
  const [schedule, setSchedule] = useState<WeeklyScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadCanRetry, setLoadCanRetry] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<DoctorFieldErrors>({});
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleDayErrors, setScheduleDayErrors] = useState<
    Record<number, string>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setLoadCanRetry(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [meta, doctor] = await Promise.all([
          fetchMetadata(),
          id ? findAdminDoctorById(id) : Promise.resolve(null),
        ]);

        if (!active) {
          return;
        }

        setMetadata(meta);
        setValues(doctor ? valuesFromDoctor(doctor) : createEmptyValues());
        setSchedule(
          doctor
            ? [...doctor.weeklySchedule].sort(
                (a, b) => a.dayOfWeek - b.dayOfWeek,
              )
            : [],
        );
        setFieldErrors({});
        setScheduleError(null);
        setScheduleDayErrors({});
        setSubmitError(null);
        setLoadError(null);
      } catch (err) {
        if (active) {
          setLoadError(isApiError(err) ? err.message : ar.errors.generic);
          setLoadCanRetry(!isUnauthorizedError(err));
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
  }, [id, reloadKey]);

  function updateValue<Key extends keyof DoctorFormValues>(
    key: Key,
    value: DoctorFormValues[Key],
    errorKey?: keyof DoctorFieldErrors,
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errorKey && fieldErrors[errorKey]) {
      setFieldErrors((prev) => ({ ...prev, [errorKey]: undefined }));
    }
  }

  function handleScheduleChange(next: WeeklyScheduleEntry[]) {
    setSchedule(next);
    setScheduleError(null);
    setScheduleDayErrors({});
  }

  function applyServerError(err: unknown) {
    if (!isApiError(err)) {
      setSubmitError(ar.errors.generic);
      return;
    }

    if (err.code === "HAS_FUTURE_APPOINTMENTS") {
      setFieldErrors((prev) => ({
        ...prev,
        isActive: ar.admin.doctorForm.cannotDeactivate,
      }));
      setSubmitError(ar.admin.doctorForm.cannotDeactivate);
      return;
    }

    if (err.code === "VALIDATION_ERROR" && err.fields) {
      const nextErrors: DoctorFieldErrors = {};
      for (const key of DOCTOR_FIELD_KEYS) {
        const message = err.fields[key];
        if (message) {
          nextErrors[key] = message;
        }
      }
      setFieldErrors((prev) => ({ ...prev, ...nextErrors }));

      const serverScheduleError =
        err.fields.weeklySchedule ??
        err.fields.startTime ??
        err.fields.endTime ??
        err.fields.dayOfWeek;
      if (serverScheduleError) {
        setScheduleError(serverScheduleError);
      }

      setSubmitError(ar.admin.doctorForm.validationErrorTitle);
      return;
    }

    setSubmitError(err.message);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextFieldErrors = validateValues(values);
    const scheduleValidation = validateSchedule(schedule);
    const hasScheduleErrors =
      Boolean(scheduleValidation.generalError) ||
      Object.keys(scheduleValidation.dayErrors).length > 0;

    setFieldErrors(nextFieldErrors);
    setScheduleError(scheduleValidation.generalError ?? null);
    setScheduleDayErrors(scheduleValidation.dayErrors);
    setSubmitError(null);

    if (Object.keys(nextFieldErrors).length > 0 || hasScheduleErrors) {
      setSubmitError(ar.admin.doctorForm.validationErrorTitle);
      return;
    }

    setSubmitting(true);

    const baseInput: CreateAdminDoctorInput = {
      nameAr: values.nameAr.trim(),
      titleAr: values.titleAr.trim(),
      specialty: values.specialty,
      area: values.area,
      yearsOfExperience: Number(values.yearsOfExperience),
      rating: Number(values.rating),
      reviewCount: Number(values.reviewCount),
      consultationFee: Number(values.consultationFee),
      clinicName: values.clinicName.trim(),
      clinicAddress: values.clinicAddress.trim(),
      weeklySchedule: schedule,
    };

    try {
      if (id) {
        const updateInput: UpdateAdminDoctorInput = {
          ...baseInput,
          isActive: values.isActive,
        };
        await updateAdminDoctor(id, updateInput);
        navigate("/admin/doctors", {
          replace: true,
          state: { flash: "updated" },
        });
      } else {
        await createAdminDoctor(baseInput);
        navigate("/admin/doctors", {
          replace: true,
          state: { flash: "created" },
        });
      }
    } catch (err) {
      applyServerError(err);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Card padding="lg" className="text-center py-5">
        <Spinner />
      </Card>
    );
  }

  if (loadError || !metadata) {
    return (
      <ErrorState
        title={ar.admin.doctorForm.loadErrorTitle}
        message={loadError ?? ar.errors.generic}
        onRetry={loadCanRetry ? retryLoad : undefined}
      />
    );
  }

  return (
    <div>
      <AdminPageHeader
        title={
          isEdit
            ? ar.admin.doctorForm.editTitle
            : ar.admin.doctorForm.createTitle
        }
        subtitle={ar.admin.doctorForm.subtitle}
        actions={
          <Link to="/admin/doctors" className="cf-btn cf-btn--outline">
            {ar.admin.doctorForm.backToList}
          </Link>
        }
      />

      {submitError ? (
        <Alert
          variant="danger"
          title={ar.admin.doctorForm.submitErrorTitle}
          className="mb-3"
          onClose={() => setSubmitError(null)}
        >
          {submitError}
        </Alert>
      ) : null}

      <form
        className="d-flex flex-column gap-4"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <Card padding="lg">
          <div className="cf-form-section-header">
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.doctorForm.basicInfoTitle}
            </h2>
            <p className="text-body-secondary small mb-0">
              {ar.admin.doctorForm.basicInfoSubtitle}
            </p>
          </div>

          <div className="row g-3">
            <div className="col-12 col-md-6">
              <FormField
                id="doctor-name"
                label={ar.admin.doctorForm.nameLabel}
                error={fieldErrors.nameAr}
                required
              >
                <input
                  id="doctor-name"
                  type="text"
                  className={`form-control ${fieldErrors.nameAr ? "is-invalid" : ""}`}
                  placeholder={ar.admin.doctorForm.namePlaceholder}
                  value={values.nameAr}
                  aria-invalid={Boolean(fieldErrors.nameAr)}
                  onChange={(event) =>
                    updateValue("nameAr", event.target.value, "nameAr")
                  }
                />
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <FormField
                id="doctor-title"
                label={ar.admin.doctorForm.titleLabel}
                error={fieldErrors.titleAr}
                required
              >
                <input
                  id="doctor-title"
                  type="text"
                  className={`form-control ${fieldErrors.titleAr ? "is-invalid" : ""}`}
                  placeholder={ar.admin.doctorForm.titlePlaceholder}
                  value={values.titleAr}
                  aria-invalid={Boolean(fieldErrors.titleAr)}
                  onChange={(event) =>
                    updateValue("titleAr", event.target.value, "titleAr")
                  }
                />
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <FormField
                id="doctor-specialty"
                label={ar.admin.doctorForm.specialtyLabel}
                error={fieldErrors.specialty}
                required
              >
                <div className="cf-select-wrap">
                  <DoctorsIcon size={18} className="cf-select-icon" />
                  <select
                    id="doctor-specialty"
                    className={`form-select ${fieldErrors.specialty ? "is-invalid" : ""}`}
                    value={values.specialty}
                    aria-invalid={Boolean(fieldErrors.specialty)}
                    onChange={(event) =>
                      updateValue("specialty", event.target.value, "specialty")
                    }
                  >
                    <option value="">
                      {ar.admin.doctorForm.specialtyPlaceholder}
                    </option>
                    {metadata.specialties.map((specialty) => (
                      <option key={specialty.id} value={specialty.id}>
                        {specialty.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <FormField
                id="doctor-experience"
                label={ar.admin.doctorForm.experienceLabel}
                error={fieldErrors.yearsOfExperience}
                required
              >
                <input
                  id="doctor-experience"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  className={`form-control ${fieldErrors.yearsOfExperience ? "is-invalid" : ""}`}
                  value={values.yearsOfExperience}
                  aria-invalid={Boolean(fieldErrors.yearsOfExperience)}
                  onChange={(event) =>
                    updateValue(
                      "yearsOfExperience",
                      event.target.value,
                      "yearsOfExperience",
                    )
                  }
                />
              </FormField>
            </div>
          </div>
        </Card>

        <Card padding="lg">
          <div className="cf-form-section-header">
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.doctorForm.clinicTitle}
            </h2>
            <p className="text-body-secondary small mb-0">
              {ar.admin.doctorForm.clinicSubtitle}
            </p>
          </div>

          <div className="row g-3">
            <div className="col-12 col-md-6">
              <FormField
                id="doctor-clinic-name"
                label={ar.admin.doctorForm.clinicNameLabel}
                error={fieldErrors.clinicName}
                required
              >
                <input
                  id="doctor-clinic-name"
                  type="text"
                  className={`form-control ${fieldErrors.clinicName ? "is-invalid" : ""}`}
                  placeholder={ar.admin.doctorForm.clinicNamePlaceholder}
                  value={values.clinicName}
                  aria-invalid={Boolean(fieldErrors.clinicName)}
                  onChange={(event) =>
                    updateValue("clinicName", event.target.value, "clinicName")
                  }
                />
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <FormField
                id="doctor-area"
                label={ar.admin.doctorForm.areaLabel}
                error={fieldErrors.area}
                required
              >
                <div className="cf-select-wrap">
                  <AreaPinIcon size={18} className="cf-select-icon" />
                  <select
                    id="doctor-area"
                    className={`form-select ${fieldErrors.area ? "is-invalid" : ""}`}
                    value={values.area}
                    aria-invalid={Boolean(fieldErrors.area)}
                    onChange={(event) =>
                      updateValue("area", event.target.value, "area")
                    }
                  >
                    <option value="">
                      {ar.admin.doctorForm.areaPlaceholder}
                    </option>
                    {metadata.areas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </FormField>
            </div>

            <div className="col-12">
              <FormField
                id="doctor-clinic-address"
                label={ar.admin.doctorForm.clinicAddressLabel}
                error={fieldErrors.clinicAddress}
                required
              >
                <input
                  id="doctor-clinic-address"
                  type="text"
                  className={`form-control ${fieldErrors.clinicAddress ? "is-invalid" : ""}`}
                  placeholder={ar.admin.doctorForm.clinicAddressPlaceholder}
                  value={values.clinicAddress}
                  aria-invalid={Boolean(fieldErrors.clinicAddress)}
                  onChange={(event) =>
                    updateValue(
                      "clinicAddress",
                      event.target.value,
                      "clinicAddress",
                    )
                  }
                />
              </FormField>
            </div>
          </div>
        </Card>

        <Card padding="lg">
          <div className="cf-form-section-header">
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.doctorForm.pricingRatingTitle}
            </h2>
            <p className="text-body-secondary small mb-0">
              {ar.admin.doctorForm.pricingRatingSubtitle}
            </p>
          </div>

          <div className="row g-3">
            <div className="col-12 col-md-4">
              <FormField
                id="doctor-fee"
                label={ar.admin.doctorForm.feeLabel}
                error={fieldErrors.consultationFee}
                required
              >
                <input
                  id="doctor-fee"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="decimal"
                  className={`form-control ${fieldErrors.consultationFee ? "is-invalid" : ""}`}
                  value={values.consultationFee}
                  aria-invalid={Boolean(fieldErrors.consultationFee)}
                  onChange={(event) =>
                    updateValue(
                      "consultationFee",
                      event.target.value,
                      "consultationFee",
                    )
                  }
                />
              </FormField>
            </div>

            <div className="col-12 col-md-4">
              <FormField
                id="doctor-rating"
                label={ar.admin.doctorForm.ratingLabel}
                error={fieldErrors.rating}
                required
              >
                <input
                  id="doctor-rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  inputMode="decimal"
                  className={`form-control ${fieldErrors.rating ? "is-invalid" : ""}`}
                  value={values.rating}
                  aria-invalid={Boolean(fieldErrors.rating)}
                  onChange={(event) =>
                    updateValue("rating", event.target.value, "rating")
                  }
                />
              </FormField>
            </div>

            <div className="col-12 col-md-4">
              <FormField
                id="doctor-reviews"
                label={ar.admin.doctorForm.reviewCountLabel}
                error={fieldErrors.reviewCount}
                required
              >
                <input
                  id="doctor-reviews"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  className={`form-control ${fieldErrors.reviewCount ? "is-invalid" : ""}`}
                  value={values.reviewCount}
                  aria-invalid={Boolean(fieldErrors.reviewCount)}
                  onChange={(event) =>
                    updateValue(
                      "reviewCount",
                      event.target.value,
                      "reviewCount",
                    )
                  }
                />
              </FormField>
            </div>
          </div>
        </Card>

        <Card padding="lg">
          <div className="cf-form-section-header">
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.doctorForm.statusTitle}
            </h2>
            <p className="text-body-secondary small mb-0">
              {ar.admin.doctorForm.statusSubtitle}
            </p>
          </div>

          {isEdit ? (
            <div>
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <label htmlFor="doctor-active" className="cf-switch-label">
                  <input
                    id="doctor-active"
                    type="checkbox"
                    role="switch"
                    className="cf-switch-input"
                    checked={values.isActive}
                    aria-invalid={Boolean(fieldErrors.isActive)}
                    onChange={(event) =>
                      updateValue("isActive", event.target.checked, "isActive")
                    }
                  />
                  <span className="fw-semibold">
                    {ar.admin.doctorForm.isActiveLabel}
                  </span>
                </label>

                <StatusPill
                  label={
                    values.isActive
                      ? ar.admin.doctors.activeBadge
                      : ar.admin.doctors.inactiveBadge
                  }
                  tone={values.isActive ? "success" : "neutral"}
                />
              </div>

              {fieldErrors.isActive ? (
                <p className="cf-form-error mt-2 mb-0" role="alert">
                  {fieldErrors.isActive}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <p className="text-body-secondary small mb-0">
                {ar.admin.doctorForm.statusActiveCreateNote}
              </p>
              <StatusPill label={ar.admin.doctors.activeBadge} tone="success" />
            </div>
          )}
        </Card>

        <Card padding="lg">
          <div className="cf-form-section-header">
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.doctorForm.scheduleTitle}
            </h2>
            <p className="text-body-secondary small mb-0">
              {ar.admin.doctorForm.scheduleHint}
            </p>
          </div>

          {scheduleError ? (
            <Alert variant="danger" className="mb-3">
              {scheduleError}
            </Alert>
          ) : null}

          <ScheduleEditor
            value={schedule}
            onChange={handleScheduleChange}
            dayErrors={scheduleDayErrors}
          />
        </Card>

        <div className="cf-form-action-bar">
          <span className="small text-body-secondary">
            {ar.admin.doctorForm.saveBarHint}
          </span>
          <div className="cf-form-action-buttons">
            <Link to="/admin/doctors" className="cf-btn cf-btn--outline">
              {ar.admin.doctorForm.cancelButton}
            </Link>
            <Button type="submit" loading={submitting}>
              {submitting
                ? ar.admin.doctorForm.savingButton
                : ar.admin.doctorForm.saveButton}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
