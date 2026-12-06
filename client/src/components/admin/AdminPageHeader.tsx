import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { ar } from "../../content/ar";

export interface AdminPageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

function getTabClassName(isActive: boolean): string {
  return `cf-admin-tab ${isActive ? "cf-admin-tab--active" : ""}`;
}

export function AdminPageHeader({
  title,
  subtitle,
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="mb-4">
      <div className="d-flex flex-column flex-md-row align-items-start justify-content-between gap-3">
        <div>
          <p className="cf-eyebrow mb-1">{ar.admin.title}</p>
          <h1 className="h3 fw-bold mb-1">{title}</h1>
          {subtitle ? (
            <p className="text-body-secondary mb-0">{subtitle}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="d-flex flex-wrap gap-2">{actions}</div>
        ) : null}
      </div>

      <nav className="cf-admin-tabs mt-3" aria-label={ar.admin.tabsLabel}>
        <NavLink
          to="/admin/doctors"
          className={({ isActive }) => getTabClassName(isActive)}
        >
          {ar.admin.doctorsTab}
        </NavLink>
        <NavLink
          to="/admin/appointments"
          className={({ isActive }) => getTabClassName(isActive)}
        >
          {ar.admin.appointmentsTab}
        </NavLink>
      </nav>
    </div>
  );
}
