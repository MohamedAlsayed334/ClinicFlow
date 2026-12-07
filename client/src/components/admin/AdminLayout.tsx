import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ar } from "../../content/ar";
import { useAuth } from "../../hooks/useAuth";
import { Avatar, Button } from "../ui";
import {
  BrandMark,
  CalendarIcon,
  CloseIcon,
  DashboardIcon,
  DoctorsIcon,
  LogoutIcon,
  MenuIcon,
  PublicSiteIcon,
} from "./AdminIcons";

function getNavLinkClassName(isActive: boolean): string {
  return `cf-admin-nav-link ${isActive ? "cf-admin-nav-link--active" : ""}`;
}

export function AdminLayout() {
  const { user, logout } = useAuth();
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

  function closeMobileNav() {
    setMobileNavOpen(false);
  }

  async function handleLogout() {
    closeMobileNav();
    await logout().catch(() => undefined);
    navigate("/");
  }

  return (
    <div className="cf-admin-shell">
      <aside className="cf-admin-rail">
        <div className="cf-admin-rail-header">
          <Link to="/admin" className="cf-brand" onClick={closeMobileNav}>
            <BrandMark />
            <span>{ar.appName}</span>
            <span className="cf-admin-brand-tag">{ar.admin.brandTag}</span>
          </Link>

          <button
            type="button"
            className="cf-nav-toggle cf-admin-menu-toggle"
            aria-expanded={mobileNavOpen}
            aria-controls="admin-navigation"
            aria-label={mobileNavOpen ? ar.nav.closeMenu : ar.nav.openMenu}
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            {mobileNavOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>

        <div
          id="admin-navigation"
          className={`cf-admin-rail-body ${mobileNavOpen ? "cf-admin-rail-body--open" : ""}`}
        >
          <nav aria-label={ar.admin.navLabel} className="cf-admin-nav">
            <ul className="cf-admin-nav-list">
              <li>
                <NavLink
                  to="/admin"
                  end
                  onClick={closeMobileNav}
                  className={({ isActive }) => getNavLinkClassName(isActive)}
                >
                  <DashboardIcon />
                  <span>{ar.admin.nav.dashboard}</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/doctors"
                  onClick={closeMobileNav}
                  className={({ isActive }) => getNavLinkClassName(isActive)}
                >
                  <DoctorsIcon />
                  <span>{ar.admin.nav.doctors}</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/appointments"
                  onClick={closeMobileNav}
                  className={({ isActive }) => getNavLinkClassName(isActive)}
                >
                  <CalendarIcon />
                  <span>{ar.admin.nav.appointments}</span>
                </NavLink>
              </li>
            </ul>
          </nav>

          <div className="cf-admin-rail-footer">
            <Link
              to="/"
              className="cf-admin-nav-link cf-admin-public-link"
              onClick={closeMobileNav}
            >
              <PublicSiteIcon />
              <span>{ar.admin.nav.publicSite}</span>
            </Link>

            {user ? (
              <div className="cf-admin-user-card">
                <div className="d-flex align-items-center gap-2 min-w-0">
                  <Avatar name={user.name} size="sm" />
                  <div className="min-w-0">
                    <div className="fw-bold text-truncate small">
                      {user.name}
                    </div>
                    <div className="cf-admin-user-role text-truncate">
                      {ar.admin.nav.roleLabel}
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  className="cf-admin-logout-btn"
                  onClick={() => void handleLogout()}
                >
                  <span className="d-inline-flex align-items-center justify-content-center gap-2">
                    <LogoutIcon />
                    <span>{ar.nav.logout}</span>
                  </span>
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
