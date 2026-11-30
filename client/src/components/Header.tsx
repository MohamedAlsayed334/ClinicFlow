import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { getRoleRedirectPath } from "../api/authApi";
import type { UserRole } from "../api/types";
import { useAuth } from "../context/useAuth";
import { ar } from "../content/ar";
import { CloseIcon, MedicalLogoSvg, MenuIcon } from "./Icons";

const PRIMARY_NAV_ITEMS = [
  { to: "/", label: ar.nav.home, end: true },
  { to: "/doctors", label: ar.nav.doctors },
  { to: "/lookup", label: ar.nav.lookup },
];

const ROLE_NAV_LINKS: Record<UserRole, { to: string; label: string }> = {
  patient: {
    to: getRoleRedirectPath("patient"),
    label: ar.auth.myAppointmentsNav,
  },
  doctor: {
    to: getRoleRedirectPath("doctor"),
    label: ar.auth.doctorDashboardNav,
  },
  employee: {
    to: getRoleRedirectPath("employee"),
    label: ar.auth.employeeDeskNav,
  },
  admin: {
    to: getRoleRedirectPath("admin"),
    label: ar.auth.adminDashboardNav,
  },
};

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `cf-nav-link ${isActive ? "cf-nav-link-active" : ""}`.trim();

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    closeMenu();
    await logout();
    navigate("/");
  };

  const roleLink = user ? ROLE_NAV_LINKS[user.role] : null;

  const renderNavLinks = (onSelect?: () => void) => (
    <>
      {PRIMARY_NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={navClass}
          onClick={onSelect}
        >
          {item.label}
        </NavLink>
      ))}
      {roleLink && (
        <NavLink to={roleLink.to} className={navClass} onClick={onSelect}>
          {roleLink.label}
        </NavLink>
      )}
    </>
  );

  const renderAuthLinks = (onSelect?: () => void) =>
    user ? (
      <>
        <span className="small fw-semibold text-secondary px-2">
          {user.name}
        </span>
        <button
          type="button"
          className="btn cf-btn-outline"
          onClick={() => void handleLogout()}
        >
          {ar.auth.logoutButton}
        </button>
      </>
    ) : (
      <>
        <Link to="/login" className="btn cf-btn-outline" onClick={onSelect}>
          {ar.nav.login}
        </Link>
        <Link to="/register" className="btn cf-btn-primary" onClick={onSelect}>
          {ar.nav.register}
        </Link>
      </>
    );

  return (
    <header className="cf-header">
      <div className="container py-2">
        <div className="d-flex align-items-center justify-content-between gap-2">
          <Link to="/" className="cf-brand-link" onClick={closeMenu}>
            <MedicalLogoSvg size={36} />
            <span>{ar.appName}</span>
          </Link>

          <nav
            aria-label={ar.nav.primaryNavLabel}
            className="d-none d-lg-flex align-items-center gap-1"
          >
            {renderNavLinks()}
          </nav>

          <div className="d-none d-lg-flex align-items-center gap-2">
            {renderAuthLinks()}
          </div>

          <button
            type="button"
            className="btn cf-btn-outline d-lg-none cf-touch-target px-2"
            aria-expanded={menuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={menuOpen ? ar.nav.closeMenu : ar.nav.openMenu}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <CloseIcon size={20} /> : <MenuIcon size={22} />}
          </button>
        </div>

        {menuOpen && (
          <div
            id="mobile-primary-nav"
            className="d-lg-none border-top mt-2 pt-3 pb-2"
          >
            <nav
              aria-label={ar.nav.mobileNavLabel}
              className="d-flex flex-column gap-1 mb-3"
            >
              {renderNavLinks(closeMenu)}
            </nav>
            <div className="d-grid gap-2">{renderAuthLinks(closeMenu)}</div>
          </div>
        )}
      </div>
    </header>
  );
}
