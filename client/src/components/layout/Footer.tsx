import { Link } from "react-router-dom";
import { ar } from "../../content/ar";
import { useAuth } from "../../hooks/useAuth";

export function Footer() {
  const { user } = useAuth();

  return (
    <footer className="cf-footer mt-auto">
      <div className="container cf-footer-inner">
        <span>{ar.footer.brandLine}</span>
        <nav className="cf-footer-links" aria-label={ar.appName}>
          <Link to="/doctors" className="cf-footer-link">
            {ar.footer.doctors}
          </Link>
          <Link to="/lookup" className="cf-footer-link">
            {ar.footer.lookup}
          </Link>
          {user ? (
            <Link to="/my-appointments" className="cf-footer-link">
              {ar.footer.myAppointments}
            </Link>
          ) : (
            <Link to="/login" className="cf-footer-link">
              {ar.footer.login}
            </Link>
          )}
        </nav>
      </div>
    </footer>
  );
}
