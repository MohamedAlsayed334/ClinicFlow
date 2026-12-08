import type { ReactNode } from "react";
import { ar } from "../content/ar";

interface AdminPageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  eyebrow?: string;
}

export function AdminPageHeader({
  title,
  subtitle,
  actions,
  eyebrow = ar.admin.eyebrow,
}: AdminPageHeaderProps) {
  return (
    <header className="cf-admin-page-header mb-4">
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
        <div className="min-w-0">
          <p className="cf-eyebrow mb-1">{eyebrow}</p>
          <h1 className="h3 fw-bold mb-1">{title}</h1>
          {subtitle ? <p className="text-secondary mb-0">{subtitle}</p> : null}
        </div>
        {actions ? (
          <div className="cf-admin-page-actions d-flex flex-wrap gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  );
}
