import type { ReactNode } from "react";
import { ar } from "../../content/ar";

export interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  error,
  hint,
  required = false,
  className = "",
  children,
}: FormFieldProps) {
  const classes = ["cf-form-field", className].filter(Boolean).join(" ");

  return (
    <div className={classes}>
      <label htmlFor={id} className="cf-form-label">
        {label}
        {required ? (
          <span className="cf-form-required" aria-hidden="true">
            {ar.common.requiredMark}
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="cf-form-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="cf-form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
