import { useState } from "react";
import { resolveApiAssetUrl } from "../api/client";

export const DEFAULT_DOCTOR_IMAGE = "/images/doctor-default.svg";

interface DoctorImageProps {
  nameAr: string;
  imageUrl?: string | null;
  size?: "md" | "lg";
  className?: string;
}

export function DoctorImage({
  nameAr,
  imageUrl,
  size = "md",
  className = "",
}: DoctorImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedUrl = resolveApiAssetUrl(imageUrl);
  const activeSrc =
    resolvedUrl && failedSrc !== resolvedUrl
      ? resolvedUrl
      : DEFAULT_DOCTOR_IMAGE;

  const frameClass =
    size === "lg"
      ? "cf-doctor-avatar-frame cf-doctor-avatar-frame-lg"
      : "cf-doctor-avatar-frame";

  return (
    <div className={`${frameClass} ${className}`.trim()}>
      <img
        src={activeSrc}
        alt={nameAr}
        className="cf-doctor-avatar-img"
        loading="lazy"
        onError={() => {
          if (resolvedUrl) {
            setFailedSrc(resolvedUrl);
          }
        }}
      />
    </div>
  );
}
