import type { ReactNode } from "react";
import { ar } from "../../content/ar";
import { Button, Card, Spinner } from "../ui";

export type StatCardTone = "primary" | "success" | "danger" | "info";

export interface StatCardProps {
  title: string;
  icon: ReactNode;
  tone?: StatCardTone;
  value: number | null;
  unitLabel: string;
  emptyLabel: string;
  loading: boolean;
  error: string | null;
  canRetry: boolean;
  onRetry: () => void;
}

export function StatCard({
  title,
  icon,
  tone = "primary",
  value,
  unitLabel,
  emptyLabel,
  loading,
  error,
  canRetry,
  onRetry,
}: StatCardProps) {
  return (
    <Card padding="md" className="cf-stat-card h-100">
      <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <h2 className="cf-stat-title mb-0">{title}</h2>
        <span
          className={`cf-stat-icon cf-stat-icon--${tone}`}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>

      <div className="cf-stat-body">
        {loading ? (
          <div className="py-2">
            <Spinner size="sm" label={ar.common.loading} />
          </div>
        ) : error ? (
          <div className="cf-stat-error" role="alert">
            <p className="small mb-2">{error}</p>
            {canRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                {ar.common.retry}
              </Button>
            ) : null}
          </div>
        ) : value === null || value === 0 ? (
          <div>
            <p className="cf-stat-value cf-stat-value--empty mb-1">0</p>
            <p className="small text-body-secondary mb-0">{emptyLabel}</p>
          </div>
        ) : (
          <div>
            <p className="cf-stat-value mb-1">{value}</p>
            <p className="small text-body-secondary mb-0">{unitLabel}</p>
          </div>
        )}
      </div>
    </Card>
  );
}
