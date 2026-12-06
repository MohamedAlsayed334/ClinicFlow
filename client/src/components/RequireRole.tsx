import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getRoleRedirectPath } from "../api/authApi";
import type { UserRole } from "../api/types";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { Spinner } from "./Spinner";

interface RequireRoleProps {
  allowed: readonly UserRole[];
  children: ReactNode;
}

export function RequireRole({ allowed, children }: RequireRoleProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Spinner label={ar.common.loading} />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!allowed.includes(user.role)) {
    return <Navigate to={getRoleRedirectPath(user.role)} replace />;
  }

  return <>{children}</>;
}
