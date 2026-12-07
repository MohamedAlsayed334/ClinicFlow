import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ar } from "../../content/ar";
import { useAuth } from "../../hooks/useAuth";
import { Avatar } from "../ui";

export function Header() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleDocumentClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleDocumentClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function closeMenus() {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }

  async function handleLogout() {
    closeMenus();
    await logout().catch(() => undefined);
    navigate("/");
  }

  return (
    <header className="cf-header">
      <div className="container cf-header-inner">
        <Link to="/" className="cf-brand" onClick={closeMenus}>
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <rect width="28" height="28" rx="8" fill="#DFF2F0" />
            <path
              d="M14 7v14M7 14h14"
              stroke="#168C9A"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <span>{ar.appName}</span>
        </Link>

        <button
          type="button"
          className="cf-nav-toggle"
          aria-expanded={mobileMenuOpen}
          aria-controls="main-navigation"
          aria-label={mobileMenuOpen ? ar.nav.closeMenu : ar.nav.openMenu}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          ) : (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
          )}
        </button>

        <nav
          id="main-navigation"
          aria-label={ar.appName}
          className={`cf-nav-collapse ${mobileMenuOpen ? "cf-nav-collapse--open" : ""}`}
        >
          <ul className="cf-nav-links">
            <li>
              <NavLink
                to="/"
                end
                onClick={closeMenus}
                className={({ isActive }) =>
                  `cf-nav-link ${isActive ? "cf-nav-link--active" : ""}`
                }
              >
                {ar.nav.home}
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/doctors"
                onClick={closeMenus}
                className={({ isActive }) =>
                  `cf-nav-link ${isActive ? "cf-nav-link--active" : ""}`
                }
              >
                {ar.nav.doctors}
              </NavLink>
            </li>
            <li>
              <Link
                to="/#how-it-works"
                onClick={closeMenus}
                className="cf-nav-link"
              >
                {ar.nav.howItWorks}
              </Link>
            </li>
            <li>
              <NavLink
                to="/lookup"
                onClick={closeMenus}
                className={({ isActive }) =>
                  `cf-nav-link ${isActive ? "cf-nav-link--active" : ""}`
                }
              >
                {ar.nav.cancelBooking}
              </NavLink>
            </li>
          </ul>

          <div className="cf-nav-actions">
            {!isLoading && !user ? (
              <Link
                to="/login"
                onClick={closeMenus}
                className="cf-nav-link text-primary fw-semibold"
              >
                {ar.nav.login}
              </Link>
            ) : null}

            {!isLoading && user ? (
              <>
                {user.role === "admin" ? (
                  <NavLink
                    to="/admin/doctors"
                    onClick={closeMenus}
                    className={({ isActive }) =>
                      `cf-nav-link ${isActive ? "cf-nav-link--active" : ""}`
                    }
                  >
                    {ar.nav.adminDashboard}
                  </NavLink>
                ) : null}

                <div className="cf-user-menu" ref={menuContainerRef}>
                  <button
                    type="button"
                    className="cf-user-trigger"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    aria-label={ar.nav.accountMenu}
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                  >
                    <span className="d-inline-flex align-items-center gap-2">
                      <Avatar name={user.name} size="sm" />
                      <span>{user.name}</span>
                    </span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>

                  {userMenuOpen ? (
                    <div className="cf-user-dropdown" role="menu">
                      <Link
                        to="/my-appointments"
                        role="menuitem"
                        className="cf-dropdown-item"
                        onClick={closeMenus}
                      >
                        {ar.nav.myAppointments}
                      </Link>
                      {user.role === "admin" ? (
                        <Link
                          to="/admin/doctors"
                          role="menuitem"
                          className="cf-dropdown-item"
                          onClick={closeMenus}
                        >
                          {ar.nav.adminDashboard}
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        role="menuitem"
                        className="cf-dropdown-item cf-dropdown-item--danger"
                        onClick={() => void handleLogout()}
                      >
                        {ar.nav.logout}
                      </button>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}

            <Link
              to="/doctors"
              onClick={closeMenus}
              className="cf-btn cf-btn--primary"
            >
              {ar.nav.bookNow}
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
