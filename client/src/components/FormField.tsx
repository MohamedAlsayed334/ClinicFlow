import type { ReactNode } from "react";

interface FormFieldRenderProps {
  id: string;
  describedBy?: string;
  invalid: boolean;
}

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: (props: FormFieldRenderProps) => ReactNode;
}

export function FormField({
  id,
  label,
  error,
  hint,
  children,
}: FormFieldProps) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="mb-3">
      <label htmlFor={id} className="form-label fw-semibold mb-1">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error && (
        <div id={hintId} className="form-text">
          {hint}
        </div>
      )}
      {error && (
        <div id={errorId} className="invalid-feedback d-block fw-semibold">
          {error}
        </div>
      )}
    </div>
  );
}
