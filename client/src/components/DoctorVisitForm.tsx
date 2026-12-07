import { useId, useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import type { RecordVisitPayload } from "../api/types";
import { ar } from "../content/ar";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { FormField } from "./FormField";

const MIN_TEXT_LENGTH = 2;
const MAX_TEXT_LENGTH = 2000;
const MAX_NOTES_LENGTH = 5000;

interface DoctorVisitFormValues {
  symptomsAr: string;
  diagnosisAr: string;
  notesAr: string;
}

interface DoctorVisitFormErrors {
  symptomsAr?: string;
  diagnosisAr?: string;
  notesAr?: string;
}

export interface DoctorVisitFormProps {
  initialValues?: RecordVisitPayload;
  submitLabel: string;
  submittingLabel?: string;
  errorTitle?: string;
  onSubmit: (payload: RecordVisitPayload) => Promise<void>;
  onCancel?: () => void;
  cancelLabel?: string;
}

function validate(values: DoctorVisitFormValues): DoctorVisitFormErrors {
  const errors: DoctorVisitFormErrors = {};
  const symptomsAr = values.symptomsAr.trim();
  const diagnosisAr = values.diagnosisAr.trim();
  const notesAr = values.notesAr.trim();

  if (
    symptomsAr.length < MIN_TEXT_LENGTH ||
    symptomsAr.length > MAX_TEXT_LENGTH
  ) {
    errors.symptomsAr = ar.doctorWorkspace.invalidSymptoms;
  }
  if (
    diagnosisAr.length < MIN_TEXT_LENGTH ||
    diagnosisAr.length > MAX_TEXT_LENGTH
  ) {
    errors.diagnosisAr = ar.doctorWorkspace.invalidDiagnosis;
  }
  if (notesAr.length === 0 || notesAr.length > MAX_NOTES_LENGTH) {
    errors.notesAr = ar.doctorWorkspace.invalidNotes;
  }

  return errors;
}

function mapServerFields(
  fields: Record<string, string> | undefined,
): DoctorVisitFormErrors {
  if (!fields) {
    return {};
  }
  const errors: DoctorVisitFormErrors = {};
  if (fields.symptomsAr) {
    errors.symptomsAr = fields.symptomsAr;
  }
  if (fields.diagnosisAr) {
    errors.diagnosisAr = fields.diagnosisAr;
  }
  if (fields.notesAr) {
    errors.notesAr = fields.notesAr;
  }
  return errors;
}

export function DoctorVisitForm({
  initialValues,
  submitLabel,
  submittingLabel = ar.doctorWorkspace.savingVisitButton,
  errorTitle = ar.doctorWorkspace.visitSaveErrorTitle,
  onSubmit,
  onCancel,
  cancelLabel = ar.doctorWorkspace.cancelEditButton,
}: DoctorVisitFormProps) {
  const fieldId = useId();
  const [values, setValues] = useState<DoctorVisitFormValues>({
    symptomsAr: initialValues?.symptomsAr ?? "",
    diagnosisAr: initialValues?.diagnosisAr ?? "",
    notesAr: initialValues?.notesAr ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<DoctorVisitFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field: keyof DoctorVisitFormValues, value: string) => {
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
        symptomsAr: values.symptomsAr.trim(),
        diagnosisAr: values.diagnosisAr.trim(),
        notesAr: values.notesAr.trim(),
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
        id={`${fieldId}-symptoms`}
        label={ar.doctorWorkspace.symptomsLabel}
        error={fieldErrors.symptomsAr}
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            rows={3}
            className={`form-control cf-form-control ${
              invalid ? "is-invalid" : ""
            }`.trim()}
            value={values.symptomsAr}
            placeholder={ar.doctorWorkspace.symptomsPlaceholder}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(event) => updateField("symptomsAr", event.target.value)}
          />
        )}
      </FormField>

      <FormField
        id={`${fieldId}-diagnosis`}
        label={ar.doctorWorkspace.diagnosisLabel}
        error={fieldErrors.diagnosisAr}
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            rows={3}
            className={`form-control cf-form-control ${
              invalid ? "is-invalid" : ""
            }`.trim()}
            value={values.diagnosisAr}
            placeholder={ar.doctorWorkspace.diagnosisPlaceholder}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(event) => updateField("diagnosisAr", event.target.value)}
          />
        )}
      </FormField>

      <FormField
        id={`${fieldId}-notes`}
        label={ar.doctorWorkspace.notesLabel}
        error={fieldErrors.notesAr}
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            rows={4}
            className={`form-control cf-form-control ${
              invalid ? "is-invalid" : ""
            }`.trim()}
            value={values.notesAr}
            placeholder={ar.doctorWorkspace.notesPlaceholder}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(event) => updateField("notesAr", event.target.value)}
          />
        )}
      </FormField>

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
