import { apiFetch } from "./client";
import type {
  ClinicInfo,
  DoctorDetail,
  DoctorSlotsResponse,
  ListDoctorsParams,
  ListDoctorsResponse,
  MetadataResponse,
} from "./types";

export function fetchMetadata(): Promise<MetadataResponse> {
  return apiFetch<MetadataResponse>("/metadata");
}

export async function fetchClinic(): Promise<ClinicInfo | null> {
  const data = await apiFetch<{ clinic?: ClinicInfo }>("/clinic");
  return data.clinic ?? null;
}

export function fetchDoctors(
  params: ListDoctorsParams = {},
): Promise<ListDoctorsResponse> {
  const search = new URLSearchParams();
  if (params.specialtyId) {
    search.set("specialtyId", params.specialtyId);
  }
  if (params.maxFee !== undefined) {
    search.set("maxFee", String(params.maxFee));
  }
  if (params.sort) {
    search.set("sort", params.sort);
  }
  if (params.page !== undefined) {
    search.set("page", String(params.page));
  }
  if (params.pageSize !== undefined) {
    search.set("pageSize", String(params.pageSize));
  }

  const query = search.toString();
  return apiFetch<ListDoctorsResponse>(
    query ? `/doctors?${query}` : "/doctors",
  );
}

export function fetchDoctorById(id: string): Promise<DoctorDetail> {
  return apiFetch<DoctorDetail>(`/doctors/${encodeURIComponent(id)}`);
}

export function fetchDoctorSlots(id: string): Promise<DoctorSlotsResponse> {
  return apiFetch<DoctorSlotsResponse>(
    `/doctors/${encodeURIComponent(id)}/slots`,
  );
}
