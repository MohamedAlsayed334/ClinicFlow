import { ar } from "../content/ar";

interface SpinnerProps {
  label?: string;
  className?: string;
}

export function Spinner({
  label = ar.common.loading,
  className = "",
}: SpinnerProps) {
  return (
    <div
      className={`d-flex flex-column align-items-center justify-content-center py-5 gap-3 ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      <div
        className="spinner-border text-primary"
        style={{ width: "2.5rem", height: "2.5rem" }}
        aria-hidden="true"
      />
      <span className="fw-semibold text-secondary">{label}</span>
    </div>
  );
}
