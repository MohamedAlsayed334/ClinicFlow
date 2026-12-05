import type { ReactNode } from "react";
import { ar } from "../../content/ar";
import { Button } from "./Button";
import { Card } from "./Card";

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  action?: ReactNode;
  className?: string;
}

export function ErrorState({
  title = ar.common.errorDefaultTitle,
  message = ar.errors.generic,
  onRetry,
  action,
  className = "",
}: ErrorStateProps) {
  return (
    <Card padding="lg" className={className}>
      <div className="cf-state-box" role="alert">
        <div className="cf-state-icon cf-state-icon--danger" aria-hidden="true">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5" />
            <circle cx="12" cy="16.5" r="0.75" fill="currentColor" />
          </svg>
        </div>
        <h3 className="h5 fw-bold mb-0">{title}</h3>
        <p className="text-body-secondary mb-0">{message}</p>
        {onRetry ? (
          <div className="mt-2">
            <Button variant="primary" onClick={onRetry}>
              {ar.common.retry}
            </Button>
          </div>
        ) : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </Card>
  );
}
