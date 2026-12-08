import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import { Button } from "./Button";
import {
  CalendarIcon,
  CloseIcon,
  DashboardIcon,
  ExternalLinkIcon,
  LogoutIcon,
  MedicalLogoSvg,
  MenuIcon,
  MoonIcon,
  StethoscopeIcon,
  SunIcon,
  UserCheckIcon,
  UsersIcon,
} from "./Icons";

interface AdminNavItem {
  to: string;
  label: string;
  end?: boolean;
  icon: ReactNode;
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    to: "/admin",
    label: ar.admin.nav.dashboard,
    end: true,
    icon: <DashboardIcon size={20} />,
  },
  {
    to: "/admin/doctors",
    label: ar.admin.nav.doctors,
    icon: <StethoscopeIcon size={20} />,
  },
  {
    to: "/admin/appointments",
    label: ar.admin.nav.appointments,
    icon: <CalendarIcon size={20} />,
  },
  {
    to: "/admin/staff",
    label: ar.admin.nav.staff,
    icon: <UsersIcon size={20} />,
  },
  {
    to: "/employee/appointments",
    label: ar.admin.nav.employeeDesk,
    icon: <UserCheckIcon size={20} />,
  },
];

function getNavLinkClassName(isActive: boolean): string {
  return `cf-admin-nav-link ${isActive ? "cf-admin-nav-link--active" : ""}`.trim();
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const closeMobileNav = () => setMobileNavOpen(false);

  const handleLogout = async () => {
    closeMobileNav();
    await logout();
    navigate("/");
  };

  const themeLabel =
    theme === "dark" ? ar.nav.switchToLight : ar.nav.switchToDark;

  return (
    <div className="cf-admin-shell">
      <aside className="cf-admin-rail">
        <div className="cf-admin-rail-header">
          <Link to="/admin" className="cf-admin-brand" onClick={closeMobileNav}>
            <MedicalLogoSvg size={32} />
            <span>{ar.appName}</span>
            <span className="cf-admin-brand-tag">{ar.admin.brandTag}</span>
          </Link>

          <button
            type="button"
            className="btn cf-btn-outline cf-touch-target px-2 cf-admin-rail-toggle"
            aria-expanded={mobileNavOpen}
            aria-controls="admin-navigation"
            aria-label={mobileNavOpen ? ar.nav.closeMenu : ar.nav.openMenu}
            onClick={() => setMobileNavOpen((previous) => !previous)}
          >
            {mobileNavOpen ? <CloseIcon size={18} /> : <MenuIcon size={20} />}
          </button>
        </div>

        <div
          id="admin-navigation"
          className={`cf-admin-rail-body ${
            mobileNavOpen ? "cf-admin-rail-body--open" : ""
          }`.trim()}
        >
          <nav aria-label={ar.admin.navLabel}>
            <ul className="cf-admin-nav-list">
              {ADMIN_NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={closeMobileNav}
                    className={({ isActive }) => getNavLinkClassName(isActive)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="cf-admin-rail-footer">
            <Link
              to="/"
              className="cf-admin-nav-link cf-admin-public-link"
              onClick={closeMobileNav}
            >
              <ExternalLinkIcon size={18} />
              <span>{ar.admin.nav.publicSite}</span>
            </Link>

            <Button
              variant="outline"
              className="cf-admin-theme-btn w-100"
              onClick={toggleTheme}
            >
              {theme === "dark" ? (
                <SunIcon size={18} />
              ) : (
                <MoonIcon size={18} />
              )}
              <span>{themeLabel}</span>
            </Button>

            {user ? (
              <div className="cf-admin-user-card">
                <div className="d-flex align-items-center gap-2 min-w-0">
                  <span className="cf-admin-avatar" aria-hidden="true">
                    {user.name.trim().charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <div className="fw-bold text-truncate small">
                      {user.name}
                    </div>
                    <div className="cf-admin-user-role text-truncate">
                      {ar.admin.roleLabel}
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="cf-admin-logout-btn w-100"
                  onClick={() => void handleLogout()}
                >
                  <LogoutIcon size={18} />
                  <span className="ms-2">{ar.auth.logoutButton}</span>
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      <main className="cf-admin-main">
        <div className="cf-admin-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
