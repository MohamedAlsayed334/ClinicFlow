import { apiFetch } from "./client";
import type {
  AddPrescriptionPayload,
  DoctorQueueResponse,
  DoctorVisitDto,
  PatientHistoryResponse,
  PrescriptionRecord,
  RecordVisitPayload,
  UpdateVisitPayload,
} from "./types";

export function listDoctorAppointments(): Promise<DoctorQueueResponse> {
  return apiFetch<DoctorQueueResponse>("/doctor/appointments");
}

export function getDoctorPatientHistory(
  patientId: string,
): Promise<PatientHistoryResponse> {
  return apiFetch<PatientHistoryResponse>(
    `/doctor/patients/${encodeURIComponent(patientId)}/history`,
  );
}

export async function recordDoctorVisit(
  code: string,
  payload: RecordVisitPayload,
): Promise<DoctorVisitDto> {
  const data = await apiFetch<{ visit: DoctorVisitDto }>(
    `/doctor/appointments/${encodeURIComponent(code)}/visits`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return data.visit;
}

export async function updateDoctorVisit(
  visitId: string,
  payload: UpdateVisitPayload,
): Promise<DoctorVisitDto> {
  const data = await apiFetch<{ visit: DoctorVisitDto }>(
    `/doctor/visits/${encodeURIComponent(visitId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return data.visit;
}

export async function addDoctorPrescription(
  visitId: string,
  payload: AddPrescriptionPayload,
): Promise<PrescriptionRecord> {
  const data = await apiFetch<{ prescription: PrescriptionRecord }>(
    `/doctor/visits/${encodeURIComponent(visitId)}/prescriptions`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return data.prescription;
}
