import type { ReactNode } from "react";

type AlertVariant = "danger" | "warning" | "success" | "info";

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Alert({
  variant = "info",
  title,
  children,
  className = "",
}: AlertProps) {
  return (
    <div
      className={`alert alert-${variant} rounded-3 border-0 shadow-sm mb-0 ${className}`.trim()}
      role="alert"
    >
      {title && <div className="fw-bold mb-1">{title}</div>}
      <div>{children}</div>
    </div>
  );
}
