import { Link } from "react-router-dom";
import { ar } from "../content/ar";
import { MedicalLogoSvg } from "./Icons";

export function Footer() {
  return (
    <footer className="cf-footer mt-5">
      <div className="container py-4 py-md-5">
        <div className="row g-4 align-items-start">
          <div className="col-12 col-md-5">
            <div className="d-flex align-items-center gap-2 mb-2">
              <MedicalLogoSvg size={32} />
              <span className="h5 mb-0 fw-bold text-white">{ar.appName}</span>
            </div>
            <p className="small text-light opacity-75 mb-2">
              {ar.footer.about}
            </p>
            <p className="small text-info mb-0">{ar.footer.timezoneNote}</p>
          </div>

          <div className="col-12 col-sm-6 col-md-4">
            <h2 className="h6 fw-bold text-white mb-2">
              {ar.footer.quickLinks}
            </h2>
            <ul className="list-unstyled d-flex flex-column gap-1 mb-0">
              <li>
                <Link to="/" className="cf-footer-link">
                  {ar.nav.home}
                </Link>
              </li>
              <li>
                <Link to="/doctors" className="cf-footer-link">
                  {ar.nav.doctors}
                </Link>
              </li>
              <li>
                <Link to="/lookup" className="cf-footer-link">
                  {ar.nav.lookup}
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-12 col-sm-6 col-md-3">
            <div className="d-flex flex-column gap-1">
              <Link to="/login" className="cf-footer-link">
                {ar.nav.login}
              </Link>
              <Link to="/register" className="cf-footer-link">
                {ar.nav.register}
              </Link>
            </div>
          </div>
        </div>

        <hr className="border-secondary opacity-25 my-3" />

        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 small opacity-75">
          <span>{`${ar.footer.copyright} 2026`}</span>
          <span>{ar.appTagline}</span>
        </div>
      </div>
    </footer>
  );
}
