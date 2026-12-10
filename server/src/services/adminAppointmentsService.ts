import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import { clinic } from "../content/clinic.js";
import {
  Appointment,
  AppointmentStatus,
  CancelledBy,
  IAppointment,
  PaymentMethod,
  PaymentStatus,
} from "../models/Appointment.js";
import { createValidationError } from "../utils/errors.js";
import { isValidObjectId, normalizePhone } from "../utils/validation.js";
import {
  AppointmentDto,
  cancelAppointmentAsAdmin,
  markAppointmentNoShowById,
  rescheduleAppointmentById,
} from "./appointmentsService.js";

const ALLOWED_STATUSES: readonly AppointmentStatus[] = [
  "confirmed",
  "cancelled",
  "no_show",
];
const ALLOWED_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "pending",
  "paid",
  "refund_pending",
  "refunded",
  "failed",
];
const ALLOWED_PAYMENT_METHODS: readonly PaymentMethod[] = ["cash", "online"];
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export interface AdminAppointmentsQuery {
  doctorId?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: string;
  pageSize?: string;
}

export interface AdminAppointmentDto {
  id: string;
  code: string;
  doctor: {
    id: string;
    nameAr: string;
    clinicName: string;
    clinicAddress: string;
  };
  patientName: string;
  patientPhone: string;
  patientUserId: string | null;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  checkedInAt: string | null;
  bookedByName: string | null;
  cancelledAt: string | null;
  cancelledBy: CancelledBy | null;
  canCancel: boolean;
}

export interface AdminAppointmentsResult {
  items: AdminAppointmentDto[];
  total: number;
  page: number;
  pageSize: number;
}

interface DoctorSummary {
  _id: Types.ObjectId;
  nameAr: string;
}

interface BookedBySummary {
  name: string;
}

type AppointmentRecord = Pick<
  IAppointment,
  | "code"
  | "user"
  | "patientName"
  | "patientPhone"
  | "startsAt"
  | "endsAt"
  | "status"
  | "paymentMethod"
  | "paymentStatus"
  | "checkedInAt"
  | "cancelledAt"
  | "cancelledBy"
> & { _id: Types.ObjectId };

type AppointmentWithDoctor = AppointmentRecord & {
  doctor: DoctorSummary;
  bookedBy?: BookedBySummary | null;
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseDateFilter(
  value: string | undefined,
  fields: Record<string, string>,
  key: "from" | "to",
): Date | undefined {
  if (value === undefined) {
    return undefined;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    fields[key] = ar.invalidDateFilter;
    return undefined;
  }
  return parsed;
}

function parsePositiveInteger(
  value: string | undefined,
  fallback: number,
  max: number,
): number | undefined {
  if (value === undefined) {
    return fallback;
  }
  if (!/^\d+$/.test(value)) {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    return undefined;
  }
  return parsed;
}

function toAdminAppointmentDto(
  appointment: AppointmentWithDoctor,
): AdminAppointmentDto {
  return {
    id: String(appointment._id),
    code: appointment.code,
    doctor: {
      id: String(appointment.doctor._id),
      nameAr: appointment.doctor.nameAr,
      clinicName: clinic.nameAr,
      clinicAddress: clinic.addressAr,
    },
    patientName: appointment.patientName,
    patientPhone: appointment.patientPhone,
    patientUserId: appointment.user ? String(appointment.user) : null,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    status: appointment.status,
    paymentMethod: appointment.paymentMethod,
    paymentStatus: appointment.paymentStatus,
    checkedInAt: appointment.checkedInAt?.toISOString() ?? null,
    bookedByName: appointment.bookedBy?.name ?? null,
    cancelledAt: appointment.cancelledAt?.toISOString() ?? null,
    cancelledBy: appointment.cancelledBy ?? null,
    canCancel: appointment.status === "confirmed",
  };
}

export async function listAdminAppointments(
  query: AdminAppointmentsQuery,
): Promise<AdminAppointmentsResult> {
  const fields: Record<string, string> = {};
  const filter: Record<string, unknown> = {};

  if (query.doctorId !== undefined) {
    if (!isValidObjectId(query.doctorId)) {
      fields.doctorId = ar.doctorNotFound;
    } else {
      filter.doctor = new Types.ObjectId(query.doctorId);
    }
  }

  if (query.status !== undefined) {
    if (!ALLOWED_STATUSES.includes(query.status as AppointmentStatus)) {
      fields.status = ar.invalidAppointmentStatus;
    } else {
      filter.status = query.status;
    }
  }

  if (query.paymentStatus !== undefined) {
    if (
      !ALLOWED_PAYMENT_STATUSES.includes(query.paymentStatus as PaymentStatus)
    ) {
      fields.paymentStatus = ar.invalidPaymentStatus;
    } else {
      filter.paymentStatus = query.paymentStatus;
    }
  }

  if (query.paymentMethod !== undefined) {
    if (
      !ALLOWED_PAYMENT_METHODS.includes(query.paymentMethod as PaymentMethod)
    ) {
      fields.paymentMethod = ar.invalidPaymentMethod;
    } else {
      filter.paymentMethod = query.paymentMethod;
    }
  }

  const from = parseDateFilter(query.from, fields, "from");
  const to = parseDateFilter(query.to, fields, "to");
  if (from && to && to.getTime() < from.getTime()) {
    fields.to = ar.invalidDateRange;
  }
  if (from || to) {
    const startsAt: Record<string, Date> = {};
    if (from) {
      startsAt.$gte = from;
    }
    if (to) {
      startsAt.$lte = to;
    }
    filter.startsAt = startsAt;
  }

  if (query.q !== undefined && query.q.trim().length > 0) {
    const term = query.q.trim();
    filter.$or = [
      { code: term.toUpperCase() },
      { patientPhone: normalizePhone(term) },
      { patientName: { $regex: escapeRegex(term), $options: "i" } },
    ];
  }

  const page = parsePositiveInteger(query.page, 1, 10_000);
  if (page === undefined) {
    fields.page = ar.invalidPage;
  }
  const pageSize = parsePositiveInteger(
    query.pageSize,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
  );
  if (pageSize === undefined) {
    fields.pageSize = ar.invalidPageSize;
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  const resolvedPage = page ?? 1;
  const resolvedPageSize = pageSize ?? DEFAULT_PAGE_SIZE;

  const [appointments, total] = await Promise.all([
    Appointment.find(filter)
      .populate<{ doctor: DoctorSummary }>("doctor", "nameAr")
      .populate("bookedBy", "name")
      .sort({ startsAt: -1 })
      .skip((resolvedPage - 1) * resolvedPageSize)
      .limit(resolvedPageSize)
      .lean<AppointmentWithDoctor[]>(),
    Appointment.countDocuments(filter),
  ]);

  return {
    items: appointments.map(toAdminAppointmentDto),
    total,
    page: resolvedPage,
    pageSize: resolvedPageSize,
  };
}

export async function cancelAdminAppointment(
  id: string,
): Promise<AppointmentDto> {
  return cancelAppointmentAsAdmin(id);
}

export async function rescheduleAdminAppointment(
  id: string,
  startsAt: string,
): Promise<AppointmentDto> {
  return rescheduleAppointmentById(id, { startsAt });
}

export async function markAdminAppointmentNoShow(
  id: string,
): Promise<AppointmentDto> {
  return markAppointmentNoShowById(id);
}
