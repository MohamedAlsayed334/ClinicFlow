import type { ReactNode } from "react";
import { Card } from "./Card";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Card className="text-center py-5">
      <div className="mb-3 d-inline-flex align-items-center justify-content-center rounded-circle p-3 bg-light text-primary">
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
          <path d="M8.5 11h5" />
        </svg>
      </div>
      <h3 className="h5 fw-bold mb-2">{title}</h3>
      {description && (
        <p className="text-secondary mb-3 mx-auto" style={{ maxWidth: "42ch" }}>
          {description}
        </p>
      )}
      {action && <div className="d-flex justify-content-center">{action}</div>}
    </Card>
  );
}
