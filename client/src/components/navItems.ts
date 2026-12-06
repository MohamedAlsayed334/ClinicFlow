import type { UserRole } from "../api/types";
import { ar } from "../content/ar";

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const GUEST_NAV_ITEMS: readonly NavItem[] = [
  { to: "/", label: ar.nav.home, end: true },
  { to: "/doctors", label: ar.nav.doctors },
  { to: "/lookup", label: ar.nav.lookup },
];

const ROLE_NAV_ITEMS: Record<UserRole, readonly NavItem[]> = {
  patient: [
    { to: "/", label: ar.nav.home, end: true },
    { to: "/doctors", label: ar.nav.doctors },
    { to: "/my-appointments", label: ar.auth.myAppointmentsNav },
    { to: "/my-records", label: ar.auth.myRecordsNav },
  ],
  doctor: [{ to: "/doctor/appointments", label: ar.auth.doctorDashboardNav }],
  employee: [{ to: "/employee/appointments", label: ar.auth.employeeDeskNav }],
  admin: [
    { to: "/admin/doctors", label: ar.auth.adminDoctorsNav },
    { to: "/admin/appointments", label: ar.auth.adminAppointmentsNav },
    { to: "/employee/appointments", label: ar.auth.employeeDeskNav },
  ],
};

/** Returns navigation items appropriate for the current user's role. */
export function getNavItemsForRole(role: UserRole | null): readonly NavItem[] {
  return role ? ROLE_NAV_ITEMS[role] : GUEST_NAV_ITEMS;
}
