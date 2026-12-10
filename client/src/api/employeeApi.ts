import { apiFetch } from "./client";
import type {
  CreateEmployeeAppointmentPayload,
  EmployeeQueueResponse,
  QueueAppointmentDto,
  RecordCashPaymentResponse,
} from "./types";

export function listEmployeeAppointments(): Promise<EmployeeQueueResponse> {
  return apiFetch<EmployeeQueueResponse>("/employee/appointments");
}

export async function createEmployeeAppointment(
  payload: CreateEmployeeAppointmentPayload,
): Promise<QueueAppointmentDto> {
  const data = await apiFetch<{ appointment: QueueAppointmentDto }>(
    "/employee/appointments",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return data.appointment;
}

export async function checkInEmployeeAppointment(
  code: string,
  phone: string,
): Promise<QueueAppointmentDto> {
  const data = await apiFetch<{ appointment: QueueAppointmentDto }>(
    `/employee/appointments/${encodeURIComponent(code)}/check-in`,
    {
      method: "POST",
      body: JSON.stringify({ code, phone }),
    },
  );
  return data.appointment;
}

export function recordEmployeeCashPayment(
  code: string,
  phone: string,
): Promise<RecordCashPaymentResponse> {
  return apiFetch<RecordCashPaymentResponse>(
    `/employee/appointments/${encodeURIComponent(code)}/payment`,
    {
      method: "POST",
      body: JSON.stringify({ code, phone }),
    },
  );
}

export async function rescheduleEmployeeAppointment(
  code: string,
  phone: string,
  startsAt: string,
): Promise<QueueAppointmentDto> {
  const data = await apiFetch<{ appointment: QueueAppointmentDto }>(
    `/employee/appointments/${encodeURIComponent(code)}/reschedule`,
    {
      method: "POST",
      body: JSON.stringify({ code, phone, startsAt }),
    },
  );
  return data.appointment;
}

export async function markEmployeeNoShow(
  code: string,
  phone: string,
): Promise<QueueAppointmentDto> {
  const data = await apiFetch<{ appointment: QueueAppointmentDto }>(
    `/employee/appointments/${encodeURIComponent(code)}/no-show`,
    {
      method: "POST",
      body: JSON.stringify({ code, phone }),
    },
  );
  return data.appointment;
}
