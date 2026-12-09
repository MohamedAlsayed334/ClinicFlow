import { useCallback, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  createAdminDoctor,
  createDoctorAccount,
  listAdminDoctors,
  replaceAdminDoctorSchedule,
  replaceAdminDoctorTimeOff,
  updateAdminDoctor,
} from "../api/adminApi";
import { ApiError } from "../api/client";
import { fetchMetadata } from "../api/publicApi";
import type {
  AdminDoctorDto,
  AdminDoctorPayload,
  MetadataResponse,
  TimeOffEntry,
  WeeklyScheduleEntry,
} from "../api/types";
import { AdminPageHeader } from "../components/AdminPageHeader";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorState } from "../components/ErrorState";
import { FormField } from "../components/FormField";
import { Spinner } from "../components/Spinner";
import { WeeklyScheduleEditor } from "../components/WeeklyScheduleEditor";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import {
  scheduleSummary,
  schedulesMatch,
  sortWeeklySchedule,
  validateWeeklySchedule,
} from "../utils/schedule";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AdminDoctorFormValues {
  nameAr: string;
  titleAr: string;
  specialtyId: string;
  areaId: string;
  yearsOfExperience: string;
  rating: string;
  reviewCount: string;
  consultationFee: string;
  clinicName: string;
  clinicAddress: string;
  imageReference: string;
  weeklySchedule: WeeklyScheduleEntry[];
  accountEmail: string;
  accountPassword: string;
}

function emptyValues(): AdminDoctorFormValues {
  return {
    nameAr: "",
    titleAr: "",
    specialtyId: "",
    areaId: "",
    yearsOfExperience: "0",
    rating: "0",
    reviewCount: "0",
    consultationFee: "",
    clinicName: "",
    clinicAddress: "",
    imageReference: "",
    weeklySchedule: [],
    accountEmail: "",
    accountPassword: "",
  };
}

function toFormValues(doctor: AdminDoctorDto): AdminDoctorFormValues {
  return {
    nameAr: doctor.nameAr,
    titleAr: doctor.titleAr,
    specialtyId: doctor.specialty?.id ?? "",
    areaId: doctor.area?.id ?? "",
    yearsOfExperience: String(doctor.yearsOfExperience),
    rating: String(doctor.rating),
    reviewCount: String(doctor.reviewCount),
    consultationFee: String(doctor.consultationFee),
    clinicName: doctor.clinicName,
    clinicAddress: doctor.clinicAddress,
    imageReference: "",
    weeklySchedule: sortWeeklySchedule(doctor.weeklySchedule),
    accountEmail: "",
    accountPassword: "",
  };
}

function parseIntInRange(raw: string, min: number, max: number): number | null {
  if (raw.trim() === "") {
    return null;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    return null;
  }
  return value;
}

function validate(values: AdminDoctorFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  const nameAr = values.nameAr.trim();
  if (nameAr.length < 3 || nameAr.length > 60) {
    errors.nameAr = ar.admin.invalidName;
  }
  const titleAr = values.titleAr.trim();
  if (titleAr.length < 2 || titleAr.length > 60) {
    errors.titleAr = ar.admin.invalidTitle;
  }
  if (!values.specialtyId) {
    errors.specialtyId = ar.admin.invalidSpecialty;
  }
  if (!values.areaId) {
    errors.areaId = ar.admin.invalidArea;
  }
  if (parseIntInRange(values.yearsOfExperience, 0, 60) === null) {
    errors.yearsOfExperience = ar.admin.invalidYears;
  }
  const rating = Number(values.rating);
  if (
    values.rating.trim() === "" ||
    !Number.isFinite(rating) ||
    rating < 0 ||
    rating > 5
  ) {
    errors.rating = ar.admin.invalidRating;
  }
  if (parseIntInRange(values.reviewCount, 0, 1_000_000) === null) {
    errors.reviewCount = ar.admin.invalidReviewCount;
  }
  const fee = Number(values.consultationFee);
  if (
    values.consultationFee.trim() === "" ||
    !Number.isFinite(fee) ||
    fee < 1 ||
    fee > 100_000
  ) {
    errors.consultationFee = ar.admin.invalidFee;
  }
  const clinicName = values.clinicName.trim();
  if (clinicName.length < 2 || clinicName.length > 120) {
    errors.clinicName = ar.admin.invalidClinicName;
  }
  const clinicAddress = values.clinicAddress.trim();
  if (clinicAddress.length < 2 || clinicAddress.length > 120) {
    errors.clinicAddress = ar.admin.invalidClinicAddress;
  }

  Object.assign(errors, validateWeeklySchedule(values.weeklySchedule));

  const accountEmail = values.accountEmail.trim();
  if (accountEmail || values.accountPassword) {
    if (!EMAIL_PATTERN.test(accountEmail)) {
      errors.accountEmail = ar.admin.invalidAccountEmail;
    }
    if (values.accountPassword.length < 8) {
      errors.accountPassword = ar.admin.invalidAccountPassword;
    }
  }

  return errors;
}

function toPayload(
  values: AdminDoctorFormValues,
  removeExistingImage: boolean,
  isEdit: boolean,
): AdminDoctorPayload {
  const payload: AdminDoctorPayload = {
    nameAr: values.nameAr.trim(),
    titleAr: values.titleAr.trim(),
    specialtyId: values.specialtyId,
    areaId: values.areaId,
    yearsOfExperience: Number(values.yearsOfExperience),
    rating: Number(values.rating),
    reviewCount: Number(values.reviewCount),
    consultationFee: Number(values.consultationFee),
    clinicName: values.clinicName.trim(),
    clinicAddress: values.clinicAddress.trim(),
    weeklySchedule: values.weeklySchedule,
  };

  const imageReference = values.imageReference.trim();
  if (removeExistingImage) {
    payload.imageReference = null;
  } else if (imageReference) {
    payload.imageReference = imageReference;
  } else if (!isEdit) {
    payload.imageReference = null;
  }

  return payload;
}

function AdminDoctorForm({
  metadata,
  doctor,
}: {
  metadata: MetadataResponse;
  doctor: AdminDoctorDto | null;
}) {
  const [values, setValues] = useState<AdminDoctorFormValues>(() =>
    doctor ? toFormValues(doctor) : emptyValues(),
  );
  const [savedDoctor, setSavedDoctor] = useState<AdminDoctorDto | null>(doctor);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const currentDoctor = savedDoctor;
  const isEdit = currentDoctor !== null;

  const updateField = (
    field: keyof AdminDoctorFormValues,
    value: string | WeeklyScheduleEntry[],
  ) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(([key]) => key !== field),
      ),
    );
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validate(values);
    setFieldErrors(errors);
    setFormError(null);
    setSuccessMessage(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    const accountEmail = values.accountEmail.trim();
    const accountPassword = values.accountPassword;

    try {
      if (currentDoctor) {
        let updated = await updateAdminDoctor(
          currentDoctor.id,
          toPayload(values, removeExistingImage, true),
        );
        if (
          !schedulesMatch(values.weeklySchedule, currentDoctor.weeklySchedule)
        ) {
          updated = await replaceAdminDoctorSchedule(
            currentDoctor.id,
            values.weeklySchedule,
          );
        }
        if (accountEmail) {
          await createDoctorAccount(currentDoctor.id, {
            email: accountEmail,
            password: accountPassword,
          });
          setSuccessMessage(
            `${ar.admin.updateSuccess} ${ar.admin.accountSuccess}`,
          );
        } else {
          setSuccessMessage(ar.admin.updateSuccess);
        }
        setSavedDoctor(updated);
        setValues(toFormValues(updated));
        setRemoveExistingImage(false);
      } else {
        const created = await createAdminDoctor(
          toPayload(values, false, false),
        );
        if (accountEmail) {
          await createDoctorAccount(created.id, {
            email: accountEmail,
            password: accountPassword,
          });
          setSuccessMessage(
            `${ar.admin.createSuccess} ${ar.admin.accountSuccess}`,
          );
        } else {
          setSuccessMessage(ar.admin.createSuccess);
        }
        setSavedDoctor(created);
        setValues(toFormValues(created));
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields ?? {});
        setFormError(err.message);
      } else {
        setFormError(ar.common.unexpectedError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-4 py-md-5">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-12 col-lg-10">
            <AdminPageHeader
              title={isEdit ? ar.admin.formTitleEdit : ar.admin.formTitleNew}
              subtitle={ar.admin.formSubtitle}
              actions={
                <Link to="/admin/doctors" className="btn cf-btn-outline">
                  {ar.admin.backToDoctors}
                </Link>
              }
            />

            {successMessage && (
              <Alert variant="success" className="mb-4">
                {successMessage}
              </Alert>
            )}

            {formError && (
              <Alert
                variant="danger"
                title={ar.admin.saveErrorTitle}
                className="mb-4"
              >
                {formError}
              </Alert>
            )}

            <form noValidate onSubmit={(event) => void handleSubmit(event)}>
              <Card className="mb-4">
                <div className="row g-3">
                  <div className="col-12 col-md-6">
                    <FormField
                      id="admin-doctor-name"
                      label={ar.admin.nameLabel}
                      error={fieldErrors.nameAr}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="text"
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.nameAr}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("nameAr", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-12 col-md-6">
                    <FormField
                      id="admin-doctor-title"
                      label={ar.admin.titleLabel}
                      error={fieldErrors.titleAr}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="text"
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.titleAr}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("titleAr", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-12 col-md-6">
                    <FormField
                      id="admin-doctor-specialty"
                      label={ar.admin.specialtyLabel}
                      error={fieldErrors.specialtyId}
                    >
                      {({ id, describedBy, invalid }) => (
                        <select
                          id={id}
                          className={`form-select cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.specialtyId}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("specialtyId", event.target.value)
                          }
                        >
                          <option value="">{ar.admin.choosePlaceholder}</option>
                          {metadata.specialties.map((specialty) => (
                            <option key={specialty.id} value={specialty.id}>
                              {specialty.nameAr}
                            </option>
                          ))}
                        </select>
                      )}
                    </FormField>
                  </div>

                  <div className="col-12 col-md-6">
                    <FormField
                      id="admin-doctor-area"
                      label={ar.admin.areaLabel}
                      error={fieldErrors.areaId}
                    >
                      {({ id, describedBy, invalid }) => (
                        <select
                          id={id}
                          className={`form-select cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.areaId}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("areaId", event.target.value)
                          }
                        >
                          <option value="">{ar.admin.choosePlaceholder}</option>
                          {metadata.areas.map((area) => (
                            <option key={area.id} value={area.id}>
                              {area.nameAr}
                            </option>
                          ))}
                        </select>
                      )}
                    </FormField>
                  </div>

                  <div className="col-6 col-md-3">
                    <FormField
                      id="admin-doctor-years"
                      label={ar.admin.yearsLabel}
                      error={fieldErrors.yearsOfExperience}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={60}
                          step={1}
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.yearsOfExperience}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("yearsOfExperience", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-6 col-md-3">
                    <FormField
                      id="admin-doctor-rating"
                      label={ar.admin.ratingLabel}
                      error={fieldErrors.rating}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={5}
                          step={0.1}
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.rating}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("rating", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-6 col-md-3">
                    <FormField
                      id="admin-doctor-reviews"
                      label={ar.admin.reviewCountLabel}
                      error={fieldErrors.reviewCount}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.reviewCount}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("reviewCount", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-6 col-md-3">
                    <FormField
                      id="admin-doctor-fee"
                      label={ar.admin.feeLabel}
                      error={fieldErrors.consultationFee}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="number"
                          inputMode="decimal"
                          min={1}
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.consultationFee}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("consultationFee", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-12 col-md-6">
                    <FormField
                      id="admin-doctor-clinic-name"
                      label={ar.admin.clinicNameLabel}
                      error={fieldErrors.clinicName}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="text"
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.clinicName}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("clinicName", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-12 col-md-6">
                    <FormField
                      id="admin-doctor-clinic-address"
                      label={ar.admin.clinicAddressLabel}
                      error={fieldErrors.clinicAddress}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="text"
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.clinicAddress}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("clinicAddress", event.target.value)
                          }
                        />
                      )}
                    </FormField>
                  </div>

                  <div className="col-12">
                    <FormField
                      id="admin-doctor-image"
                      label={ar.admin.imageReferenceLabel}
                      hint={ar.admin.imageReferenceHint}
                      error={fieldErrors.imageReference}
                    >
                      {({ id, describedBy, invalid }) => (
                        <input
                          id={id}
                          type="text"
                          dir="ltr"
                          className={`form-control cf-form-control ${
                            invalid ? "is-invalid" : ""
                          }`.trim()}
                          value={values.imageReference}
                          aria-invalid={invalid}
                          aria-describedby={describedBy}
                          onChange={(event) =>
                            updateField("imageReference", event.target.value)
                          }
                        />
                      )}
                    </FormField>

                    {isEdit && currentDoctor?.imageUrl && (
                      <div className="form-check mb-3">
                        <input
                          id="admin-doctor-remove-image"
                          type="checkbox"
                          className="form-check-input"
                          checked={removeExistingImage}
                          onChange={(event) =>
                            setRemoveExistingImage(event.target.checked)
                          }
                        />
                        <label
                          htmlFor="admin-doctor-remove-image"
                          className="form-check-label"
                        >
                          {ar.admin.removeImageLabel}
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                <WeeklyScheduleEditor
                  entries={values.weeklySchedule}
                  errors={fieldErrors}
                  disabled={submitting}
                  onChange={(entries) => updateField("weeklySchedule", entries)}
                />

                {isEdit && currentDoctor?.weeklySchedule.length ? (
                  <p className="small text-secondary mb-0">
                    {scheduleSummary(currentDoctor.weeklySchedule)}
                  </p>
                ) : null}
              </Card>

              {isEdit && currentDoctor && (
                <TimeOffEditor
                  doctorId={currentDoctor.id}
                  initial={currentDoctor.timeOff ?? []}
                />
              )}

              <Card className="mb-4">
                <h2 className="h5 fw-bold mb-1">{ar.admin.accountTitle}</h2>
                <p className="text-secondary small mb-3">
                  {ar.admin.accountSubtitle}
                </p>

                {isEdit && currentDoctor?.hasAccount ? (
                  <span className="cf-badge cf-badge-success">
                    {ar.admin.accountBadge}
                  </span>
                ) : (
                  <div className="row g-3">
                    <div className="col-12 col-md-6">
                      <FormField
                        id="admin-doctor-account-email"
                        label={ar.admin.accountEmailLabel}
                        hint={ar.admin.accountHint}
                        error={fieldErrors.accountEmail}
                      >
                        {({ id, describedBy, invalid }) => (
                          <input
                            id={id}
                            type="email"
                            dir="ltr"
                            className={`form-control cf-form-control ${
                              invalid ? "is-invalid" : ""
                            }`.trim()}
                            value={values.accountEmail}
                            aria-invalid={invalid}
                            aria-describedby={describedBy}
                            onChange={(event) =>
                              updateField("accountEmail", event.target.value)
                            }
                          />
                        )}
                      </FormField>
                    </div>

                    <div className="col-12 col-md-6">
                      <FormField
                        id="admin-doctor-account-password"
                        label={ar.admin.accountPasswordLabel}
                        error={fieldErrors.accountPassword}
                      >
                        {({ id, describedBy, invalid }) => (
                          <input
                            id={id}
                            type="password"
                            dir="ltr"
                            autoComplete="new-password"
                            className={`form-control cf-form-control ${
                              invalid ? "is-invalid" : ""
                            }`.trim()}
                            value={values.accountPassword}
                            aria-invalid={invalid}
                            aria-describedby={describedBy}
                            onChange={(event) =>
                              updateField("accountPassword", event.target.value)
                            }
                          />
                        )}
                      </FormField>
                    </div>
                  </div>
                )}
              </Card>

              <div className="d-flex flex-wrap gap-2">
                <Button type="submit" loading={submitting}>
                  {submitting ? ar.admin.savingButton : ar.admin.saveButton}
                </Button>
                <Link to="/admin/doctors" className="btn cf-btn-outline">
                  {ar.admin.cancelButton}
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

function TimeOffEditor({
  doctorId,
  initial,
}: {
  doctorId: string;
  initial: TimeOffEntry[];
}) {
  const [entries, setEntries] = useState<TimeOffEntry[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const update = (index: number, patch: Partial<TimeOffEntry>) => {
    setEntries((prev) =>
      prev.map((e, i) => (i === index ? { ...e, ...patch } : e)),
    );
    setFieldErrors((prev) => {
      const next = { ...prev };
      const startKey = `timeOff[${index}].startDate`;
      const endKey = `timeOff[${index}].endDate`;
      return Object.fromEntries(
        Object.entries(next).filter(([k]) => k !== startKey && k !== endKey),
      );
    });
  };

  const add = () => {
    setSuccess(null);
    setError(null);
    setEntries((prev) => [...prev, { startDate: "", endDate: "" }]);
  };

  const remove = (index: number) => {
    setSuccess(null);
    setError(null);
    setFieldErrors({});
    setEntries((prev) => prev.filter((_, i) => i !== index));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    const nextErrors: Record<string, string> = {};
    entries.forEach((e, index) => {
      if (!e.startDate)
        nextErrors[`timeOff[${index}].startDate`] =
          ar.admin.timeOffInvalidRange;
      if (!e.endDate)
        nextErrors[`timeOff[${index}].endDate`] = ar.admin.timeOffInvalidRange;
      if (e.startDate && e.endDate && e.endDate < e.startDate) {
        nextErrors[`timeOff[${index}].endDate`] = ar.admin.timeOffInvalidRange;
      }
    });
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSaving(false);
      return;
    }
    try {
      const updated = await replaceAdminDoctorTimeOff(doctorId, entries);
      setEntries(updated.timeOff ?? []);
      setFieldErrors({});
      setSuccess(ar.admin.timeOffSaveSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : ar.common.unexpectedError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="mb-4">
      <h2 className="h5 fw-bold mb-1">{ar.admin.timeOffTitle}</h2>
      <p className="text-secondary small mb-3">{ar.admin.timeOffHint}</p>
      {error && (
        <Alert variant="danger" className="mb-3">
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" className="mb-3">
          {success}
        </Alert>
      )}
      {entries.length === 0 ? (
        <p className="text-secondary small">{ar.admin.timeOffEmpty}</p>
      ) : (
        <div className="d-flex flex-column gap-3 mb-3">
          {entries.map((entry, index) => {
            const startErr = fieldErrors[`timeOff[${index}].startDate`];
            const endErr = fieldErrors[`timeOff[${index}].endDate`];
            return (
              <div key={index} className="row g-2 align-items-end">
                <div className="col-12 col-md-5">
                  <label className="form-label small fw-semibold">
                    {ar.admin.timeOffStartLabel}
                  </label>
                  <input
                    type="date"
                    className={`form-control cf-form-control${startErr ? " is-invalid" : ""}`}
                    value={entry.startDate}
                    onChange={(e) =>
                      update(index, { startDate: e.target.value })
                    }
                  />
                  {startErr && (
                    <div className="invalid-feedback d-block">{startErr}</div>
                  )}
                </div>
                <div className="col-12 col-md-5">
                  <label className="form-label small fw-semibold">
                    {ar.admin.timeOffEndLabel}
                  </label>
                  <input
                    type="date"
                    className={`form-control cf-form-control${endErr ? " is-invalid" : ""}`}
                    value={entry.endDate}
                    onChange={(e) => update(index, { endDate: e.target.value })}
                  />
                  {endErr && (
                    <div className="invalid-feedback d-block">{endErr}</div>
                  )}
                </div>
                <div className="col-12 col-md-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => remove(index)}
                  >
                    {ar.admin.timeOffRemoveButton}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="d-flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={add}>
          {ar.admin.timeOffAddButton}
        </Button>
        <Button type="button" onClick={() => void save()} disabled={saving}>
          {saving ? ar.common.loading : ar.admin.timeOffSaveButton}
        </Button>
      </div>
    </Card>
  );
}
export default function AdminDoctorFormPage() {
  const { id } = useParams<{ id: string }>();

  const load = useCallback(async () => {
    if (!id) {
      const metadata = await fetchMetadata();
      return { metadata, doctor: null as AdminDoctorDto | null };
    }
    const [metadata, doctors] = await Promise.all([
      fetchMetadata(),
      listAdminDoctors(),
    ]);
    const doctor = doctors.doctors.find((item) => item.id === id);
    if (!doctor) {
      throw new ApiError(404, "NOT_FOUND", ar.admin.doctorNotFound);
    }
    return { metadata, doctor };
  }, [id]);

  const { data, loading, error, retry } = useAsyncQuery(
    `admin-doctor-form:${id ?? "new"}`,
    load,
  );

  return (
    <div>
      {loading && (
        <section className="py-4 py-md-5">
          <div className="container">
            <Spinner label={ar.admin.loadingForm} />
          </div>
        </section>
      )}

      {!loading && error && (
        <section className="py-4 py-md-5">
          <div className="container">
            <ErrorState
              title={ar.admin.loadFormError}
              message={error.message}
              onRetry={retry}
            />
          </div>
        </section>
      )}

      {!loading && data && (
        <AdminDoctorForm
          key={data.doctor?.id ?? "new"}
          metadata={data.metadata}
          doctor={data.doctor}
        />
      )}
    </div>
  );
}
