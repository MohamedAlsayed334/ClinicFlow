import { Link } from "react-router-dom";
import type { DoctorListItem } from "../api/types";
import { ar } from "../content/ar";
import { formatCairoSlotSummary } from "../utils/dateTime";
import { DoctorImage } from "./DoctorImage";
import { DoctorHeaderBadges } from "./DoctorProfileMeta";
import { CalendarIcon, ClockIcon, MapPinIcon, WalletIcon } from "./Icons";
import {
  formatDoctorClinicLocation,
  formatDoctorExperience,
} from "../utils/doctorFormat";

interface DoctorCardProps {
  doctor: DoctorListItem;
}

export function DoctorCard({ doctor }: DoctorCardProps) {
  const nextSlotText = doctor.nextAvailableSlot
    ? formatCairoSlotSummary(doctor.nextAvailableSlot)
    : ar.doctors.noSlotsNext7Days;

  return (
    <article className="cf-doctor-card p-3 p-md-4 h-100 d-flex flex-column justify-content-between gap-3">
      <div>
        <div className="d-flex align-items-start gap-3">
          <DoctorImage nameAr={doctor.nameAr} imageUrl={doctor.imageUrl} />
          <div className="min-w-0 flex-grow-1">
            <DoctorHeaderBadges doctor={doctor} />
            <h3 className="h5 fw-bold mb-1 text-break">{doctor.nameAr}</h3>
            <p className="text-secondary small mb-1">{doctor.titleAr}</p>
            <div className="small fw-semibold text-primary">
              {formatDoctorExperience(doctor.yearsOfExperience)}
            </div>
          </div>
        </div>

        <hr className="my-3 opacity-25" />

        <div className="d-flex flex-column gap-2">
          <div className="cf-info-row">
            <MapPinIcon className="flex-shrink-0 mt-1 text-primary" />
            <span>{formatDoctorClinicLocation(doctor)}</span>
          </div>
          {doctor.workingHoursLabel && (
            <div className="cf-info-row">
              <ClockIcon className="flex-shrink-0 mt-1 text-primary" />
              <span>
                {`${ar.doctors.workingHoursLabel}: `}
                <span className="cf-ltr-inline fw-semibold">
                  {doctor.workingHoursLabel}
                </span>
              </span>
            </div>
          )}
          <div className="cf-info-row">
            <WalletIcon className="flex-shrink-0 mt-1 text-primary" />
            <span>
              {`${ar.doctors.consultationFeeLabel}: `}
              <strong className="cf-ltr-inline">
                {`${doctor.consultationFee} ${ar.common.currency}`}
              </strong>
            </span>
          </div>
        </div>
      </div>

      <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center justify-content-between gap-2 pt-2 border-top">
        <div
          className={`cf-slot-pill ${
            doctor.nextAvailableSlot ? "" : "cf-slot-pill-muted"
          }`.trim()}
        >
          <CalendarIcon size={16} className="flex-shrink-0" />
          <span>{nextSlotText}</span>
        </div>

        <Link
          to={`/doctors/${doctor.id}`}
          className="btn cf-btn-primary text-nowrap"
        >
          {ar.doctors.bookAction}
        </Link>
      </div>
    </article>
  );
}
