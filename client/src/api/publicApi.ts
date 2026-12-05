import { apiRequest, buildQueryString } from "./client";
import type {
  DoctorDetail,
  DoctorSlotsResponse,
  ListDoctorsParams,
  ListDoctorsResponse,
  MetadataResponse,
} from "./types";

export async function fetchMetadata(): Promise<MetadataResponse> {
  return apiRequest<MetadataResponse>("/metadata");
}

export async function fetchDoctors(
  params: ListDoctorsParams = {},
): Promise<ListDoctorsResponse> {
  const query = buildQueryString({
    specialtyId: params.specialtyId,
    areaId: params.areaId,
    minRating: params.minRating,
    maxFee: params.maxFee,
    sort: params.sort,
    page: params.page,
    pageSize: params.pageSize,
  });
  return apiRequest<ListDoctorsResponse>(`/doctors${query}`);
}

export async function fetchDoctorById(id: string): Promise<DoctorDetail> {
  return apiRequest<DoctorDetail>(`/doctors/${encodeURIComponent(id)}`);
}

export async function fetchDoctorSlots(
  id: string,
): Promise<DoctorSlotsResponse> {
  return apiRequest<DoctorSlotsResponse>(
    `/doctors/${encodeURIComponent(id)}/slots`,
  );
}
