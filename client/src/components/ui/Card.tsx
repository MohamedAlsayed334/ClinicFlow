import type { HTMLAttributes, ReactNode } from "react";

export type CardPadding = "sm" | "md" | "lg";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: CardPadding;
  children: ReactNode;
}

export function Card({
  padding = "md",
  className = "",
  children,
  ...rest
}: CardProps) {
  const classes = ["cf-card", `cf-card--${padding}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}
