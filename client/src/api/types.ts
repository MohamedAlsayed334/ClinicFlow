export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
  };
}

export interface MetadataItem {
  id: string;
  nameAr: string;
}

export interface MetadataResponse {
  specialties: MetadataItem[];
  areas: MetadataItem[];
}

export type DoctorSort = "earliest" | "rating" | "fee";

export interface WeeklyScheduleEntry {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface DoctorListItem {
  id: string;
  nameAr: string;
  titleAr: string;
  specialty: MetadataItem;
  area: MetadataItem;
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
  workingHoursLabel: string;
  nextAvailableSlot: string | null;
  imageUrl?: string | null;
}

export interface DoctorDetail extends DoctorListItem {
  weeklySchedule: WeeklyScheduleEntry[];
}

export interface ListDoctorsParams {
  specialtyId?: string;
  areaId?: string;
  minRating?: number;
  maxFee?: number;
  sort?: DoctorSort;
  page?: number;
  pageSize?: number;
}

export interface ListDoctorsResponse {
  items: DoctorListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface GeneratedSlot {
  startsAt: string;
}

export interface GeneratedDaySlots {
  date: string;
  label: string;
  slots: GeneratedSlot[];
}

export interface DoctorSlotsResponse {
  days: GeneratedDaySlots[];
}
