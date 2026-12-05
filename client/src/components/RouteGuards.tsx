import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { ar } from "../content/ar";
import { useAuth } from "../hooks/useAuth";
import { ErrorState, Spinner } from "./ui";

export function RequireAuth() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="container py-5 text-center">
        <Spinner />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function RequireAdmin() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="container py-5 text-center">
        <Spinner />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.role !== "admin") {
    return (
      <div className="container py-5">
        <ErrorState
          title={ar.errors.forbiddenTitle}
          message={ar.errors.forbiddenMessage}
          action={
            <Link to="/" className="cf-btn cf-btn--primary">
              {ar.common.backHome}
            </Link>
          }
        />
      </div>
    );
  }

  return <Outlet />;
}
