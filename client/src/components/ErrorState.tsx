import { ar } from "../content/ar";
import { Button } from "./Button";
import { Card } from "./Card";

interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  return (
    <Card className="text-center py-5 border-danger-subtle">
      <div
        className="mb-3 d-inline-flex align-items-center justify-content-center rounded-circle p-3 text-danger"
        style={{ backgroundColor: "var(--color-danger-soft)" }}
      >
        <svg
          width="34"
          height="34"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5" />
          <circle cx="12" cy="16.5" r="0.6" fill="currentColor" />
        </svg>
      </div>
      <h3 className="h5 fw-bold mb-2">{title}</h3>
      <p className="text-secondary mb-4 mx-auto" style={{ maxWidth: "44ch" }}>
        {message}
      </p>
      {onRetry && (
        <Button variant="primary" onClick={onRetry}>
          {ar.common.retry}
        </Button>
      )}
    </Card>
  );
}
