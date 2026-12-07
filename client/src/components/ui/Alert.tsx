import type { ReactNode } from "react";
import { ar } from "../../content/ar";

export type AlertVariant = "info" | "success" | "warning" | "danger";

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  onClose?: () => void;
  onRetry?: () => void;
  className?: string;
  children: ReactNode;
}

export function Alert({
  variant = "info",
  title,
  onClose,
  onRetry,
  className = "",
  children,
}: AlertProps) {
  const classes = ["cf-alert", `cf-alert--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} role="alert">
      <div className="flex-grow-1">
        {title ? <div className="fw-bold mb-1">{title}</div> : null}
        <div>{children}</div>
        {onRetry ? (
          <button type="button" className="cf-alert-retry" onClick={onRetry}>
            {ar.common.retry}
          </button>
        ) : null}
      </div>
      {onClose ? (
        <button
          type="button"
          className="cf-alert-close"
          aria-label={ar.common.close}
          onClick={onClose}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6L6 18" />
            <path d="M6 6l12 12" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
