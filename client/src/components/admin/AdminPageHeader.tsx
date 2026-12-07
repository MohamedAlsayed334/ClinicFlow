import type { ReactNode } from "react";
import { ar } from "../../content/ar";

export interface AdminPageHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
}

export function AdminPageHeader({
  title,
  subtitle,
  eyebrow = ar.admin.title,
  actions,
}: AdminPageHeaderProps) {
  return (
    <header className="cf-admin-page-header mb-4">
      <div className="d-flex flex-column flex-md-row align-items-stretch align-items-md-center justify-content-between gap-3">
        <div className="min-w-0">
          {eyebrow ? <p className="cf-eyebrow mb-1">{eyebrow}</p> : null}
          <h1 className="h3 fw-bold mb-1">{title}</h1>
          {subtitle ? (
            <p className="text-body-secondary mb-0">{subtitle}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="cf-admin-page-actions">{actions}</div>
        ) : null}
      </div>
    </header>
  );
}
