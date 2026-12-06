import { Link } from "react-router-dom";
import { getRoleRedirectPath } from "../api/authApi";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { ClockIcon, MedicalLogoSvg } from "./Icons";
import { getNavItemsForRole } from "./navItems";

export function Footer() {
  const { user } = useAuth();
  const quickLinks = getNavItemsForRole(user?.role ?? null);

  return (
    <footer className="cf-footer">
      <div className="container py-4 py-md-5">
        <div className="row g-4 align-items-start">
          <div className="col-12 col-lg-5">
            <div className="d-flex align-items-center gap-2 mb-3">
              <MedicalLogoSvg size={34} />
              <span className="h5 mb-0 fw-bold text-white">{ar.appName}</span>
            </div>
            <p className="small text-light opacity-75 mb-3 lh-lg">
              {ar.footer.about}
            </p>
            <div className="cf-footer-badge">
              <ClockIcon size={15} className="flex-shrink-0" />
              <span>{ar.footer.timezoneNote}</span>
            </div>
          </div>

          <div className="col-12 col-sm-6 col-lg-4">
            <h2 className="h6 fw-bold text-white mb-2 px-1">
              {ar.footer.quickLinks}
            </h2>
            <ul className="list-unstyled row row-cols-2 g-1 mb-0">
              {quickLinks.map((item) => (
                <li key={item.to} className="col">
                  <Link to={item.to} className="cf-footer-link w-100">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-12 col-sm-6 col-lg-3">
            <div className="cf-footer-card">
              <h2 className="h6 fw-bold text-white mb-2">
                {ar.footer.accountSectionTitle}
              </h2>
              {user ? (
                <div className="d-flex flex-column gap-2">
                  <div className="small text-light opacity-75">
                    {ar.footer.signedInAs}
                  </div>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="fw-bold text-white">{user.name}</span>
                    <span className="cf-user-role-tag">
                      {ar.auth.roleLabels[user.role]}
                    </span>
                  </div>
                  <Link
                    to={
                      user.role === "patient"
                        ? "/doctors"
                        : getRoleRedirectPath(user.role)
                    }
                    className="btn cf-btn-primary btn-sm mt-1 w-100"
                  >
                    {user.role === "patient"
                      ? ar.footer.bookNewAppointment
                      : ar.auth.roleLabels[user.role]}
                  </Link>
                </div>
              ) : (
                <div className="d-grid gap-2">
                  <Link to="/login" className="btn cf-btn-primary btn-sm">
                    {ar.nav.login}
                  </Link>
                  <Link
                    to="/register"
                    className="cf-footer-link justify-content-center border border-secondary border-opacity-50"
                  >
                    {ar.nav.register}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <hr className="border-light opacity-25 my-4" />

        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 small text-light opacity-75 text-center text-sm-start">
          <span>{`${ar.footer.copyright} 2026`}</span>
          <span>{ar.appTagline}</span>
        </div>
      </div>
    </footer>
  );
}
