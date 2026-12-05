import type { ReactNode } from "react";
import { ar } from "../../content/ar";
import { Card } from "./Card";

export interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title = ar.common.emptyDefaultTitle,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <Card padding="lg" className={className}>
      <div className="cf-state-box">
        <div className="cf-state-icon" aria-hidden="true">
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
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
        </div>
        <h3 className="h5 fw-bold mb-0">{title}</h3>
        {description ? (
          <p className="text-body-secondary mb-0">{description}</p>
        ) : null}
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </Card>
  );
}
