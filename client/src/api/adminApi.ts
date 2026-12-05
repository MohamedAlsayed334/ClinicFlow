import { apiRequest, buildQueryString } from "./client";
import type {
  AdminAppointmentFilters,
  AdminAppointmentListResponse,
  AdminAppointmentResponse,
  AdminDoctorListResponse,
  AdminDoctorResponse,
  CreateAdminDoctorInput,
  UpdateAdminDoctorInput,
  WeeklyScheduleEntry,
} from "./types";

export async function fetchAdminDoctors(
  page = 1,
  pageSize = 10,
): Promise<AdminDoctorListResponse> {
  const query = buildQueryString({ page, pageSize });
  return apiRequest<AdminDoctorListResponse>(`/admin/doctors${query}`);
}

export async function createAdminDoctor(
  input: CreateAdminDoctorInput,
): Promise<AdminDoctorResponse> {
  return apiRequest<AdminDoctorResponse>("/admin/doctors", {
    method: "POST",
    body: input,
  });
}

export async function updateAdminDoctor(
  id: string,
  input: UpdateAdminDoctorInput,
): Promise<AdminDoctorResponse> {
  return apiRequest<AdminDoctorResponse>(
    `/admin/doctors/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: input,
    },
  );
}

export async function replaceAdminDoctorSchedule(
  id: string,
  weeklySchedule: WeeklyScheduleEntry[],
): Promise<AdminDoctorResponse> {
  return apiRequest<AdminDoctorResponse>(
    `/admin/doctors/${encodeURIComponent(id)}/schedule`,
    {
      method: "PUT",
      body: { weeklySchedule },
    },
  );
}

export async function deleteAdminDoctor(
  id: string,
): Promise<AdminDoctorResponse> {
  return apiRequest<AdminDoctorResponse>(
    `/admin/doctors/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export async function fetchAdminAppointments(
  filters: AdminAppointmentFilters = {},
): Promise<AdminAppointmentListResponse> {
  const query = buildQueryString({
    status: filters.status,
    doctorId: filters.doctorId,
    date: filters.date,
    page: filters.page,
    pageSize: filters.pageSize,
  });
  return apiRequest<AdminAppointmentListResponse>(
    `/admin/appointments${query}`,
  );
}

export async function cancelAdminAppointment(
  code: string,
): Promise<AdminAppointmentResponse> {
  return apiRequest<AdminAppointmentResponse>(
    `/admin/appointments/${encodeURIComponent(code)}/cancel`,
    { method: "POST" },
  );
}
