import { apiFetch } from "./client";
import type {
  AdminAppointmentDto,
  AdminAppointmentsQuery,
  AdminAppointmentsResponse,
  AdminDoctorDto,
  AdminDoctorPayload,
  AdminDoctorsResponse,
  AdminMetrics,
  CorrectPaymentPayload,
  CreateStaffPayload,
  DoctorAccountPayload,
  PaymentRecord,
  PaymentsResponse,
  StaffUserDto,
  WeeklyScheduleEntry,
} from "./types";

function buildQuery(
  params: Record<string, string | number | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && String(value).trim().length > 0) {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function listAdminDoctors(): Promise<AdminDoctorsResponse> {
  return apiFetch<AdminDoctorsResponse>("/admin/doctors");
}

export async function createAdminDoctor(
  payload: AdminDoctorPayload,
): Promise<AdminDoctorDto> {
  const data = await apiFetch<{ doctor: AdminDoctorDto }>("/admin/doctors", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.doctor;
}

export async function updateAdminDoctor(
  id: string,
  payload: AdminDoctorPayload,
): Promise<AdminDoctorDto> {
  const data = await apiFetch<{ doctor: AdminDoctorDto }>(
    `/admin/doctors/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return data.doctor;
}

export async function replaceAdminDoctorSchedule(
  id: string,
  weeklySchedule: WeeklyScheduleEntry[],
): Promise<AdminDoctorDto> {
  const data = await apiFetch<{ doctor: AdminDoctorDto }>(
    `/admin/doctors/${encodeURIComponent(id)}/schedule`,
    {
      method: "PUT",
      body: JSON.stringify({ weeklySchedule }),
    },
  );
  return data.doctor;
}

export async function replaceAdminDoctorTimeOff(
  id: string,
  timeOff: Array<{ startDate: string; endDate: string }>,
): Promise<AdminDoctorDto> {
  const data = await apiFetch<{ doctor: AdminDoctorDto }>(
    `/admin/doctors/${encodeURIComponent(id)}/time-off`,
    {
      method: "PUT",
      body: JSON.stringify({ timeOff }),
    },
  );
  return data.doctor;
}

export async function deactivateAdminDoctor(
  id: string,
): Promise<AdminDoctorDto> {
  const data = await apiFetch<{ doctor: AdminDoctorDto }>(
    `/admin/doctors/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return data.doctor;
}

export async function setAdminDoctorActive(
  id: string,
  isActive: boolean,
): Promise<AdminDoctorDto> {
  const data = await apiFetch<{ doctor: AdminDoctorDto }>(
    `/admin/doctors/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    },
  );
  return data.doctor;
}

export async function permanentlyDeleteAdminDoctor(
  id: string,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(
    `/admin/doctors/${encodeURIComponent(id)}/permanent`,
    { method: "DELETE" },
  );
}

export async function createDoctorAccount(
  id: string,
  payload: DoctorAccountPayload,
): Promise<{ id: string; email: string }> {
  const data = await apiFetch<{ user: { id: string; email: string } }>(
    `/admin/doctors/${encodeURIComponent(id)}/account`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return data.user;
}

export async function getAdminMetrics(): Promise<AdminMetrics> {
  const data = await apiFetch<{ metrics: AdminMetrics }>("/admin/metrics");
  return data.metrics;
}

export function listAdminAppointments(
  query: AdminAppointmentsQuery = {},
): Promise<AdminAppointmentsResponse> {
  const params = buildQuery({
    doctorId: query.doctorId,
    status: query.status,
    paymentStatus: query.paymentStatus,
    paymentMethod: query.paymentMethod,
    from: query.from,
    to: query.to,
    q: query.q,
    page: query.page,
    pageSize: query.pageSize,
  });
  return apiFetch<AdminAppointmentsResponse>(`/admin/appointments${params}`);
}

export async function cancelAdminAppointment(
  id: string,
): Promise<AdminAppointmentDto> {
  const data = await apiFetch<{ appointment: AdminAppointmentDto }>(
    `/admin/appointments/${encodeURIComponent(id)}/cancel`,
    { method: "POST" },
  );
  return data.appointment;
}

export async function rescheduleAdminAppointment(
  id: string,
  startsAt: string,
): Promise<AdminAppointmentDto> {
  const data = await apiFetch<{ appointment: AdminAppointmentDto }>(
    `/admin/appointments/${encodeURIComponent(id)}/reschedule`,
    { method: "POST", body: JSON.stringify({ startsAt }) },
  );
  return data.appointment;
}

export async function markAdminNoShow(
  id: string,
): Promise<AdminAppointmentDto> {
  const data = await apiFetch<{ appointment: AdminAppointmentDto }>(
    `/admin/appointments/${encodeURIComponent(id)}/no-show`,
    { method: "POST" },
  );
  return data.appointment;
}

export async function listAppointmentPayments(
  appointmentId: string,
): Promise<PaymentRecord[]> {
  const params = buildQuery({ appointmentId });
  const data = await apiFetch<PaymentsResponse>(`/admin/payments${params}`);
  return data.payments;
}

export async function correctPayment(
  id: string,
  payload: CorrectPaymentPayload,
): Promise<PaymentRecord> {
  const data = await apiFetch<{ payment: PaymentRecord }>(
    `/admin/payments/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return data.payment;
}

export async function retryPaymentRefund(id: string): Promise<PaymentRecord> {
  const data = await apiFetch<{ payment: PaymentRecord }>(
    `/admin/payments/${encodeURIComponent(id)}/refund/retry`,
    { method: "POST" },
  );
  return data.payment;
}

export async function listStaffUsers(): Promise<StaffUserDto[]> {
  const data = await apiFetch<{ staff: StaffUserDto[] }>("/admin/staff");
  return data.staff;
}

export async function createStaffUser(
  payload: CreateStaffPayload,
): Promise<StaffUserDto> {
  const data = await apiFetch<{ staff: StaffUserDto }>("/admin/staff", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.staff;
}

export async function resetStaffPassword(
  id: string,
  password: string,
): Promise<StaffUserDto> {
  const data = await apiFetch<{ staff: StaffUserDto }>(
    `/admin/staff/${encodeURIComponent(id)}/reset-password`,
    {
      method: "POST",
      body: JSON.stringify({ password }),
    },
  );
  return data.staff;
}

export async function deleteStaffUser(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/admin/staff/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function setStaffActive(
  id: string,
  isActive: boolean,
): Promise<StaffUserDto> {
  const data = await apiFetch<{ staff: StaffUserDto }>(
    `/admin/staff/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    },
  );
  return data.staff;
}
