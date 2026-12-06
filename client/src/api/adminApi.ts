import { ar } from "../content/ar";
import { ApiError, apiRequest, buildQueryString } from "./client";
import type {
  AdminAppointmentFilters,
  AdminAppointmentListResponse,
  AdminAppointmentResponse,
  AdminDoctor,
  AdminDoctorListResponse,
  AdminDoctorResponse,
  CreateAdminDoctorInput,
  UpdateAdminDoctorInput,
  WeeklyScheduleEntry,
} from "./types";

const ADMIN_DOCTOR_PAGE_SIZE = 20;

export async function fetchAdminDoctors(
  page = 1,
  pageSize = 10,
): Promise<AdminDoctorListResponse> {
  const query = buildQueryString({ page, pageSize });
  return apiRequest<AdminDoctorListResponse>(`/admin/doctors${query}`);
}

export async function fetchAllAdminDoctors(): Promise<AdminDoctor[]> {
  const firstPage = await fetchAdminDoctors(1, ADMIN_DOCTOR_PAGE_SIZE);
  const totalPages = Math.ceil(firstPage.total / firstPage.pageSize);
  if (totalPages <= 1) {
    return firstPage.items;
  }

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      fetchAdminDoctors(index + 2, ADMIN_DOCTOR_PAGE_SIZE),
    ),
  );

  return [
    ...firstPage.items,
    ...remainingPages.flatMap((response) => response.items),
  ];
}

export async function findAdminDoctorById(id: string): Promise<AdminDoctor> {
  let page = 1;
  let total = Number.POSITIVE_INFINITY;

  while ((page - 1) * ADMIN_DOCTOR_PAGE_SIZE < total) {
    const response = await fetchAdminDoctors(page, ADMIN_DOCTOR_PAGE_SIZE);
    const doctor = response.items.find((item) => item.id === id);
    if (doctor) {
      return doctor;
    }
    total = response.total;
    page += 1;
  }

  throw new ApiError(404, "NOT_FOUND", ar.admin.doctorForm.notFoundMessage);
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
