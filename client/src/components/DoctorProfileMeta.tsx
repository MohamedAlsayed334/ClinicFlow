import type { DoctorListItem } from "../api/types";
import { ar } from "../content/ar";
import { StarIcon } from "./Icons";

interface DoctorHeaderBadgesProps {
  doctor: DoctorListItem;
}

export function DoctorHeaderBadges({ doctor }: DoctorHeaderBadgesProps) {
  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
      <span className="cf-specialty-pill">{doctor.specialty.nameAr}</span>
      <span className="cf-rating-pill">
        <StarIcon size={14} />
        <span>{doctor.rating.toFixed(1)}</span>
        <span className="fw-normal">
          {`(${doctor.reviewCount} ${ar.doctors.reviewsSuffix})`}
        </span>
      </span>
    </div>
  );
}
