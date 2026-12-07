import { useId, useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import type { AddPrescriptionPayload } from "../api/types";
import { ar } from "../content/ar";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { FormField } from "./FormField";

const MIN_TEXT_LENGTH = 1;
const MAX_TEXT_LENGTH = 200;
const MIN_DURATION_DAYS = 1;
const MAX_DURATION_DAYS = 365;
const MAX_NOTES_LENGTH = 1000;

interface PrescriptionFormValues {
  medicationAr: string;
  doseAr: string;
  frequencyAr: string;
  durationDays: string;
  notesAr: string;
}

interface PrescriptionFormErrors {
  medicationAr?: string;
  doseAr?: string;
  frequencyAr?: string;
  durationDays?: string;
  notesAr?: string;
}

export interface PrescriptionFormProps {
  submitLabel: string;
  submittingLabel?: string;
  errorTitle?: string;
  onSubmit: (payload: AddPrescriptionPayload) => Promise<void>;
  onCancel?: () => void;
  cancelLabel?: string;
}

function validate(values: PrescriptionFormValues): PrescriptionFormErrors {
  const errors: PrescriptionFormErrors = {};
  const medicationAr = values.medicationAr.trim();
  const doseAr = values.doseAr.trim();
  const frequencyAr = values.frequencyAr.trim();
  const durationDays = Number(values.durationDays);
  const notesAr = values.notesAr.trim();

  if (
    medicationAr.length < MIN_TEXT_LENGTH ||
    medicationAr.length > MAX_TEXT_LENGTH
  ) {
    errors.medicationAr = ar.doctorWorkspace.invalidMedication;
  }
  if (doseAr.length < MIN_TEXT_LENGTH || doseAr.length > MAX_TEXT_LENGTH) {
    errors.doseAr = ar.doctorWorkspace.invalidDose;
  }
  if (
    frequencyAr.length < MIN_TEXT_LENGTH ||
    frequencyAr.length > MAX_TEXT_LENGTH
  ) {
    errors.frequencyAr = ar.doctorWorkspace.invalidFrequency;
  }
  if (
    values.durationDays.trim() === "" ||
    !Number.isInteger(durationDays) ||
    durationDays < MIN_DURATION_DAYS ||
    durationDays > MAX_DURATION_DAYS
  ) {
    errors.durationDays = ar.doctorWorkspace.invalidDuration;
  }
  if (notesAr.length > MAX_NOTES_LENGTH) {
    errors.notesAr = ar.doctorWorkspace.invalidPrescriptionNotes;
  }

  return errors;
}

function mapServerFields(
  fields: Record<string, string> | undefined,
): PrescriptionFormErrors {
  if (!fields) {
    return {};
  }
  const errors: PrescriptionFormErrors = {};
  if (fields.medicationAr) {
    errors.medicationAr = fields.medicationAr;
  }
  if (fields.doseAr) {
    errors.doseAr = fields.doseAr;
  }
  if (fields.frequencyAr) {
    errors.frequencyAr = fields.frequencyAr;
  }
  if (fields.durationDays) {
    errors.durationDays = fields.durationDays;
  }
  if (fields.notesAr) {
    errors.notesAr = fields.notesAr;
  }
  return errors;
}

export function PrescriptionForm({
  submitLabel,
  submittingLabel = ar.doctorWorkspace.savingPrescriptionButton,
  errorTitle = ar.doctorWorkspace.prescriptionSaveErrorTitle,
  onSubmit,
  onCancel,
  cancelLabel = ar.doctorWorkspace.cancelEditButton,
}: PrescriptionFormProps) {
  const fieldId = useId();
  const [values, setValues] = useState<PrescriptionFormValues>({
    medicationAr: "",
    doseAr: "",
    frequencyAr: "",
    durationDays: "",
    notesAr: "",
  });
  const [fieldErrors, setFieldErrors] = useState<PrescriptionFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field: keyof PrescriptionFormValues, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validate(values);
    setFieldErrors(errors);
    setFormError(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        medicationAr: values.medicationAr.trim(),
        doseAr: values.doseAr.trim(),
        frequencyAr: values.frequencyAr.trim(),
        durationDays: Number(values.durationDays),
        notesAr: values.notesAr.trim() || undefined,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(mapServerFields(err.fields));
        setFormError(err.message);
      } else {
        setFormError(ar.common.unexpectedError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      {formError && (
        <Alert variant="danger" title={errorTitle} className="mb-3">
          {formError}
        </Alert>
      )}

      <FormField
        id={`${fieldId}-medication`}
        label={ar.doctorWorkspace.medicationLabel}
        error={fieldErrors.medicationAr}
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            type="text"
            className={`form-control cf-form-control ${
              invalid ? "is-invalid" : ""
            }`.trim()}
            value={values.medicationAr}
            placeholder={ar.doctorWorkspace.medicationPlaceholder}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(event) =>
              updateField("medicationAr", event.target.value)
            }
          />
        )}
      </FormField>

      <div className="row g-3">
        <div className="col-12 col-md-6">
          <FormField
            id={`${fieldId}-dose`}
            label={ar.doctorWorkspace.doseLabel}
            error={fieldErrors.doseAr}
          >
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                type="text"
                className={`form-control cf-form-control ${
                  invalid ? "is-invalid" : ""
                }`.trim()}
                value={values.doseAr}
                placeholder={ar.doctorWorkspace.dosePlaceholder}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(event) => updateField("doseAr", event.target.value)}
              />
            )}
          </FormField>
        </div>

        <div className="col-12 col-md-6">
          <FormField
            id={`${fieldId}-frequency`}
            label={ar.doctorWorkspace.frequencyLabel}
            error={fieldErrors.frequencyAr}
          >
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                type="text"
                className={`form-control cf-form-control ${
                  invalid ? "is-invalid" : ""
                }`.trim()}
                value={values.frequencyAr}
                placeholder={ar.doctorWorkspace.frequencyPlaceholder}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(event) =>
                  updateField("frequencyAr", event.target.value)
                }
              />
            )}
          </FormField>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-12 col-md-6">
          <FormField
            id={`${fieldId}-duration`}
            label={ar.doctorWorkspace.durationLabel}
            error={fieldErrors.durationDays}
          >
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={MIN_DURATION_DAYS}
                max={MAX_DURATION_DAYS}
                step={1}
                className={`form-control cf-form-control ${
                  invalid ? "is-invalid" : ""
                }`.trim()}
                value={values.durationDays}
                placeholder={ar.doctorWorkspace.durationPlaceholder}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(event) =>
                  updateField("durationDays", event.target.value)
                }
              />
            )}
          </FormField>
        </div>

        <div className="col-12 col-md-6">
          <FormField
            id={`${fieldId}-notes`}
            label={ar.doctorWorkspace.prescriptionNotesLabel}
            error={fieldErrors.notesAr}
          >
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                type="text"
                className={`form-control cf-form-control ${
                  invalid ? "is-invalid" : ""
                }`.trim()}
                value={values.notesAr}
                placeholder={ar.doctorWorkspace.prescriptionNotesPlaceholder}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(event) => updateField("notesAr", event.target.value)}
              />
            )}
          </FormField>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2">
        <Button type="submit" loading={submitting}>
          {submitting ? submittingLabel : submitLabel}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        )}
      </div>
    </form>
  );
}
