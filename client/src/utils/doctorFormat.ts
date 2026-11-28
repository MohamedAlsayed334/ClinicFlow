import type { DoctorListItem } from "../api/types";
import { ar } from "../content/ar";

export function formatDoctorExperience(years: number): string {
  return `${ar.doctors.experiencePrefix} ${years} ${ar.doctors.experienceSuffix}`;
}

export function formatDoctorClinicLocation(doctor: DoctorListItem): string {
  return `${doctor.clinicName} • ${doctor.area.nameAr} — ${doctor.clinicAddress}`;
}
