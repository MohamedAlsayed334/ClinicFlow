import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { getRoleRedirectPath } from "../api/authApi";
import { useAuth } from "../context/useAuth";
import { useTheme } from "../context/useTheme";
import { ar } from "../content/ar";
import {
  CloseIcon,
  MedicalLogoSvg,
  MenuIcon,
  MoonIcon,
  SunIcon,
} from "./Icons";
import { getNavItemsForRole } from "./navItems";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `cf-nav-link ${isActive ? "cf-nav-link-active" : ""}`.trim();

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    closeMenu();
    await logout();
    navigate("/");
  };

  const navItems = getNavItemsForRole(user?.role ?? null);
  const brandTarget =
    user && user.role !== "patient" ? getRoleRedirectPath(user.role) : "/";
  const themeLabel =
    theme === "dark" ? ar.nav.switchToLight : ar.nav.switchToDark;

  const renderThemeToggle = () => (
    <button
      type="button"
      className="btn cf-btn-outline cf-touch-target px-2"
      aria-label={themeLabel}
      title={themeLabel}
      onClick={toggleTheme}
    >
      {theme === "dark" ? <SunIcon size={18} /> : <MoonIcon size={18} />}
    </button>
  );

  const renderNavLinks = (onSelect?: () => void) => (
    <>
      {navItems.map((item) => (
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
    </>
  );

  const renderAuthLinks = (onSelect?: () => void) =>
    user ? (
      <>
        <div className="cf-user-pill">
          <span className="text-truncate" style={{ maxWidth: "14ch" }}>
            {user.name}
          </span>
          <span className="cf-user-role-tag">
            {ar.auth.roleLabels[user.role]}
          </span>
        </div>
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
          <Link to={brandTarget} className="cf-brand-link" onClick={closeMenu}>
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
            {renderThemeToggle()}
            {renderAuthLinks()}
          </div>

          <div className="d-flex d-lg-none align-items-center gap-2">
            {renderThemeToggle()}
            <button
              type="button"
              className="btn cf-btn-outline cf-touch-target px-2"
              aria-expanded={menuOpen}
              aria-controls="mobile-primary-nav"
              aria-label={menuOpen ? ar.nav.closeMenu : ar.nav.openMenu}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? <CloseIcon size={20} /> : <MenuIcon size={22} />}
            </button>
          </div>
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
