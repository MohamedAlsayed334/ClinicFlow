import { ar } from "../../content/ar";

export type SpinnerSize = "sm" | "md" | "lg";

export interface SpinnerProps {
  size?: SpinnerSize;
  label?: string;
  className?: string;
}

export function Spinner({
  size = "md",
  label = ar.common.loading,
  className = "",
}: SpinnerProps) {
  const wrapClasses = ["cf-spinner-wrap", className].filter(Boolean).join(" ");
  const spinnerClasses = [
    "cf-spinner",
    size !== "md" ? `cf-spinner--${size}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapClasses} role="status" aria-live="polite">
      <span className={spinnerClasses} aria-hidden="true" />
      {label ? (
        <span className="small">{label}</span>
      ) : (
        <span className="visually-hidden">{ar.common.loading}</span>
      )}
    </div>
  );
}
