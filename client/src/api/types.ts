export type UserRole = "patient" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  user: User;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface MetadataItem {
  id: string;
  nameAr: string;
}

export interface MetadataResponse {
  specialties: MetadataItem[];
  areas: MetadataItem[];
}

export interface WeeklyScheduleEntry {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export type DoctorSort = "earliest" | "rating" | "fee";

export interface ListDoctorsParams {
  specialtyId?: string;
  areaId?: string;
  minRating?: number;
  maxFee?: number;
  sort?: DoctorSort;
  page?: number;
  pageSize?: number;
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
}

export interface DoctorDetail extends DoctorListItem {
  weeklySchedule: WeeklyScheduleEntry[];
}

export interface ListDoctorsResponse {
  items: DoctorListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SlotItem {
  startsAt: string;
}

export interface DaySlots {
  date: string;
  label: string;
  slots: SlotItem[];
}

export interface DoctorSlotsResponse {
  days: DaySlots[];
}

export type AppointmentStatus = "confirmed" | "cancelled";
export type CancelledBy = "patient" | "guest" | "admin";

export interface AppointmentDoctor {
  id: string;
  nameAr: string;
  titleAr: string;
  clinicName: string;
  clinicAddress: string;
  consultationFee: number;
}

export interface Appointment {
  code: string;
  status: AppointmentStatus;
  startsAt: string;
  endsAt: string;
  patientName: string;
  patientPhone: string;
  doctor: AppointmentDoctor;
  canCancel: boolean;
}

export interface AppointmentResponse {
  appointment: Appointment;
}

export interface CreateAppointmentInput {
  doctorId: string;
  startsAt: string;
  patientName: string;
  patientPhone: string;
}

export interface GuestAppointmentActionInput {
  code: string;
  phone: string;
}

export interface UserAppointmentsResponse {
  upcoming: Appointment[];
  past: Appointment[];
}

export interface AdminDoctor {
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
  weeklySchedule: WeeklyScheduleEntry[];
  isActive: boolean;
}

export interface AdminDoctorResponse {
  doctor: AdminDoctor;
}

export interface AdminDoctorListResponse {
  items: AdminDoctor[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreateAdminDoctorInput {
  nameAr: string;
  titleAr: string;
  specialty: string;
  area: string;
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
  weeklySchedule: WeeklyScheduleEntry[];
}

export interface UpdateAdminDoctorInput {
  nameAr?: string;
  titleAr?: string;
  specialty?: string;
  area?: string;
  yearsOfExperience?: number;
  rating?: number;
  reviewCount?: number;
  consultationFee?: number;
  clinicName?: string;
  clinicAddress?: string;
  isActive?: boolean;
  weeklySchedule?: WeeklyScheduleEntry[];
}

export interface AdminAppointment {
  code: string;
  status: AppointmentStatus;
  startsAt: string;
  endsAt: string;
  patientName: string;
  patientPhone: string;
  cancelledAt: string | null;
  cancelledBy: CancelledBy | null;
  canCancel: boolean;
  doctor: AppointmentDoctor;
}

export interface AdminAppointmentResponse {
  appointment: AdminAppointment;
}

export interface AdminAppointmentFilters {
  status?: AppointmentStatus;
  doctorId?: string;
  date?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminAppointmentListResponse {
  items: AdminAppointment[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}
