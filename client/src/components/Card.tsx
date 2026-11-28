import type { CSSProperties, ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function Card({ children, className = "", style }: CardProps) {
  return (
    <div
      className={`cf-surface-card p-3 p-md-4 ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}
