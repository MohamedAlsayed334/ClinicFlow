import type { DoctorListItem } from "../api/types";

interface DoctorHeaderBadgesProps {
  doctor: DoctorListItem;
}

export function DoctorHeaderBadges({ doctor }: DoctorHeaderBadgesProps) {
  return (
    <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
      <span className="cf-specialty-pill">{doctor.specialty.nameAr}</span>
    </div>
  );
}
