import type { ReactNode } from "react";
import { ar } from "../content/ar";
import { Button } from "./Button";
import { Card } from "./Card";
import { Spinner } from "./Spinner";

export type AdminStatTone = "primary" | "success" | "danger" | "info";

interface AdminStatCardProps {
  title: string;
  icon: ReactNode;
  value: number | null;
  unitLabel: string;
  emptyLabel: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  tone?: AdminStatTone;
  valueText?: string;
}

export function AdminStatCard({
  title,
  icon,
  value,
  unitLabel,
  emptyLabel,
  loading,
  error,
  onRetry,
  tone = "primary",
  valueText,
}: AdminStatCardProps) {
  return (
    <Card className="cf-stat-card">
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
            <Spinner label={ar.common.loading} />
          </div>
        ) : error ? (
          <div role="alert">
            <p className="small text-danger mb-2">{error}</p>
            <Button variant="outline" onClick={onRetry}>
              {ar.common.retry}
            </Button>
          </div>
        ) : value === null && valueText === undefined ? (
          <p className="small text-secondary mb-0">{emptyLabel}</p>
        ) : (
          <>
            <p
              className={`cf-stat-value mb-1 ${
                value === 0 && valueText === undefined
                  ? "cf-stat-value--empty"
                  : ""
              }`.trim()}
            >
              {valueText ?? value}
            </p>
            <p className="small text-secondary mb-0">
              {value === 0 && valueText === undefined ? emptyLabel : unitLabel}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}
