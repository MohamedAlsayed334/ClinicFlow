export type StatusPillTone = "success" | "danger" | "neutral";

export interface StatusPillProps {
  label: string;
  tone?: StatusPillTone;
  className?: string;
}

export function StatusPill({
  label,
  tone = "neutral",
  className = "",
}: StatusPillProps) {
  const classes = ["cf-status-pill", `cf-status-pill--${tone}`, className]
    .filter(Boolean)
    .join(" ");

  return <span className={classes}>{label}</span>;
}
