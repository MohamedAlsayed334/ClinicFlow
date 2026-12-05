import type { ReactNode } from "react";

export interface ChipProps {
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  as?: "button" | "span";
  className?: string;
  children: ReactNode;
}

export function Chip({
  selected,
  disabled = false,
  onClick,
  as,
  className = "",
  children,
}: ChipProps) {
  const isButton =
    as === "button" ||
    (as !== "span" && (Boolean(onClick) || selected !== undefined));
  const classes = ["cf-chip", selected ? "cf-chip--selected" : "", className]
    .filter(Boolean)
    .join(" ");

  if (isButton) {
    return (
      <button
        type="button"
        className={classes}
        aria-pressed={Boolean(selected)}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </button>
    );
  }

  return <span className={classes}>{children}</span>;
}
