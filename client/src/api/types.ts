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
}

export interface ClinicInfo {
  nameAr: string;
  addressAr: string;
  phone: string;
  hoursLabel: string;
}

export interface ClinicResponse {
  clinic: ClinicInfo;
}

export type DoctorSort = "earliest" | "fee";

export interface WeeklyScheduleEntry {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface TimeOffEntry {
  startDate: string;
  endDate: string;
}

export interface DoctorListItem {
  id: string;
  nameAr: string;
  titleAr: string;
  specialty: MetadataItem;
  yearsOfExperience: number;
  consultationFee: number;
  bioAr: string;
  servicesAr: string[];
  languagesAr: string[];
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

export type UserRole = "patient" | "doctor" | "employee" | "admin";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  user: AuthUser;
}

export interface RegisterPatientPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export type AppointmentStatus = "confirmed" | "cancelled" | "no_show";
export type PaymentMethod = "cash" | "online";
export type PaymentStatus =
  "pending" | "paid" | "refund_pending" | "refunded" | "failed";
export type CancelledBy = "patient" | "guest" | "employee" | "admin" | "system";

export interface AppointmentDoctorSummary {
  id: string;
  nameAr: string;
  clinicName: string;
  clinicAddress: string;
}

export interface AppointmentDto {
  id: string;
  code: string;
  doctor: AppointmentDoctorSummary;
  patientName: string;
  patientPhone: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  checkedInAt: string | null;
  checkedInBy: string | null;
  bookedByName?: string | null;
  canCancel: boolean;
  cancelledAt: string | null;
  cancelledBy: CancelledBy | null;
}

export interface CreateAppointmentPayload {
  doctorId: string;
  startsAt: string;
  patientName: string;
  patientPhone: string;
  paymentMethod: PaymentMethod;
}

export interface CreateAppointmentResponse {
  appointment: AppointmentDto;
  canCancel: boolean;
}

export interface CreateEmployeeAppointmentPayload {
  doctorId: string;
  startsAt: string;
  patientName: string;
  patientPhone: string;
  paymentMethod?: PaymentMethod;
}

export interface GuestAppointmentCredentials {
  code: string;
  phone: string;
}

export interface AppointmentResponse {
  appointment: AppointmentDto;
}

export interface MyAppointmentsResponse {
  upcoming: AppointmentDto[];
  past: AppointmentDto[];
}

export interface CheckoutSessionResponse {
  url: string;
  sessionId: string;
  paymentId: string;
}

export interface VisitRecord {
  id: string;
  appointmentId: string;
  symptomsAr: string;
  diagnosisAr: string;
  notesAr: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionRecord {
  id: string;
  visitId: string;
  medicationAr: string;
  doseAr: string;
  frequencyAr: string;
  durationDays: number;
  notesAr: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PatientRecord {
  appointment: {
    id: string;
    code: string;
    startsAt: string;
    endsAt: string;
    doctor: {
      id: string;
      nameAr: string;
      titleAr: string;
      clinicName: string;
    };
  };
  visit: VisitRecord;
  prescriptions: PrescriptionRecord[];
}

export interface MyRecordsResponse {
  records: PatientRecord[];
}

export interface QueueDoctorDto {
  id: string;
  nameAr: string;
  clinicName: string;
  clinicAddress: string;
  consultationFee: number;
}

export interface QueueAppointmentDto {
  id: string;
  code: string;
  patientName: string;
  patientPhone: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  checkedInAt: string | null;
  checkedInBy: string | null;
  bookedByName?: string | null;
  doctor: QueueDoctorDto;
}

export interface DoctorQueueResponse {
  today: QueueAppointmentDto[];
  upcoming: QueueAppointmentDto[];
}

export interface DoctorVisitDto extends VisitRecord {
  patientId: string | null;
  doctorId: string;
  authorId: string;
}

export interface PatientHistoryResponse {
  patient: {
    id: string | null;
    name: string;
    phone: string;
  };
  appointments: QueueAppointmentDto[];
  visits: DoctorVisitDto[];
  prescriptions: PrescriptionRecord[];
}

export interface RecordVisitPayload {
  symptomsAr: string;
  diagnosisAr: string;
  notesAr: string;
}

export interface UpdateVisitPayload {
  symptomsAr?: string;
  diagnosisAr?: string;
  notesAr?: string;
}

export interface AddPrescriptionPayload {
  medicationAr: string;
  doseAr: string;
  frequencyAr: string;
  durationDays: number;
  notesAr?: string;
}

export interface EmployeeQueueResponse {
  today: QueueAppointmentDto[];
  upcoming: QueueAppointmentDto[];
}

export interface CashPaymentDto {
  id: string;
  appointmentId: string;
  method: "cash";
  status: "paid";
  amount: number;
  currency: string;
  paidAt: string | null;
  recordedBy: string | null;
}

export interface RecordCashPaymentResponse {
  appointment: QueueAppointmentDto;
  payment: CashPaymentDto;
}

export interface AdminDoctorDto {
  id: string;
  nameAr: string;
  titleAr: string;
  specialty: MetadataItem | null;
  yearsOfExperience: number;
  consultationFee: number;
  bioAr: string;
  servicesAr: string[];
  languagesAr: string[];
  imageUrl: string | null;
  weeklySchedule: WeeklyScheduleEntry[];
  timeOff: TimeOffEntry[];
  isActive: boolean;
  hasAccount: boolean;
  createdAt: string;
}

export interface AdminDoctorPayload {
  nameAr: string;
  titleAr: string;
  specialtyId: string;
  yearsOfExperience: number;
  consultationFee: number;
  bioAr?: string;
  servicesAr?: string[];
  languagesAr?: string[];
  imageReference?: string | null;
  weeklySchedule?: WeeklyScheduleEntry[];
}

export interface AdminDoctorsResponse {
  doctors: AdminDoctorDto[];
}

export interface DoctorAccountPayload {
  email: string;
  password: string;
}

export interface StaffUserDto {
  id: string;
  name: string;
  email: string;
  role: "employee";
  isActive: boolean;
  createdAt: string;
}

export interface CreateStaffPayload {
  name: string;
  email: string;
  password: string;
}

export interface AdminAppointmentDto {
  id: string;
  code: string;
  doctor: AppointmentDoctorSummary;
  patientName: string;
  patientPhone: string;
  patientUserId: string | null;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  checkedInAt: string | null;
  bookedByName?: string | null;
  cancelledAt: string | null;
  cancelledBy: CancelledBy | null;
  canCancel: boolean;
}

export interface AdminAppointmentsQuery {
  doctorId?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminAppointmentsResponse {
  items: AdminAppointmentDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminDoctorTodayMetric {
  doctorId: string;
  nameAr: string;
  total: number;
  confirmed: number;
  cancelled: number;
  noShow: number;
  checkedIn: number;
}

export interface AdminMetrics {
  today: {
    date: string;
    perDoctor: AdminDoctorTodayMetric[];
    totals: {
      appointments: number;
      confirmed: number;
      cancelled: number;
      noShow: number;
      checkedIn: number;
    };
  };
  collectionsToday: {
    date: string;
    cashPaid: number;
    onlinePaid: number;
    refunds: number;
    net: number;
  };
  last30Days: {
    from: string;
    to: string;
    totals: {
      appointments: number;
      attended: number;
      cancelled: number;
      noShow: number;
    };
    attendanceRate: number;
    cancellationRate: number;
    noShowRate: number;
  };
}

export interface PaymentRecord {
  id: string;
  appointmentId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  currency: string;
  checkoutUrl: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  refundError: string | null;
  recordedBy: string | null;
  previousAmount: number | null;
  correctedAt: string | null;
  correctionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentsResponse {
  payments: PaymentRecord[];
}

export interface CorrectPaymentPayload {
  amount: number;
  reason?: string;
}
