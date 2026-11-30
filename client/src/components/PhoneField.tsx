import { FormField } from "./FormField";

interface PhoneFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  hint?: string;
  error?: string;
  autoComplete?: string;
  onChange: (value: string) => void;
}

export function PhoneField({
  id,
  label,
  value,
  placeholder,
  hint,
  error,
  autoComplete,
  onChange,
}: PhoneFieldProps) {
  return (
    <FormField id={id} label={label} hint={hint} error={error}>
      {({ id: fieldId, describedBy, invalid }) => (
        <input
          id={fieldId}
          type="tel"
          inputMode="tel"
          dir="ltr"
          className={`form-control cf-form-control ${
            invalid ? "is-invalid" : ""
          }`.trim()}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  );
}
