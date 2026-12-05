export type AvatarSize = "sm" | "md" | "lg";

export interface AvatarProps {
  name: string;
  size?: AvatarSize;
  className?: string;
}

function getInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed.charAt(0) : "؟";
}

export function Avatar({ name, size = "md", className = "" }: AvatarProps) {
  const classes = ["cf-avatar", `cf-avatar--${size}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} aria-hidden="true">
      {getInitial(name)}
    </span>
  );
}
