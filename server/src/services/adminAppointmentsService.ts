import { DateTime } from "luxon";
import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import {
  Appointment,
  AppointmentStatus,
  CancelledBy,
} from "../models/Appointment.js";
import { createConflictError, createNotFoundError } from "../utils/errors.js";

const CAIRO_ZONE = "Africa/Cairo";

export interface AdminAppointmentDoctorDto {
  id: string;
  nameAr: string;
  titleAr: string;
  clinicName: string;
  clinicAddress: string;
  consultationFee: number;
}

export interface AdminAppointmentDto {
  code: string;
  status: AppointmentStatus;
  startsAt: string;
  endsAt: string;
  patientName: string;
  patientPhone: string;
  cancelledAt: string | null;
  cancelledBy: CancelledBy | null;
  canCancel: boolean;
  doctor: AdminAppointmentDoctorDto;
}

export interface AdminAppointmentFilters {
  status?: AppointmentStatus;
  doctorId?: string;
  date?: string;
  page: number;
  pageSize: number;
}

export interface AdminAppointmentListResponse {
  items: AdminAppointmentDto[];
  total: number;
  page: number;
  pageSize: number;
}

interface PopulatedDoctor {
  _id: Types.ObjectId;
  nameAr: string;
  titleAr: string;
  clinicName: string;
  clinicAddress: string;
  consultationFee: number;
}

interface AdminAppointmentLean {
  _id: Types.ObjectId;
  code: string;
  doctor: PopulatedDoctor | null;
  patientName: string;
  patientPhone: string;
  startsAt: Date;
  endsAt: Date;
  status: AppointmentStatus;
  cancelledAt?: Date;
  cancelledBy?: CancelledBy;
}

function mapAppointmentToDto(
  appointment: AdminAppointmentLean,
  now: Date,
): AdminAppointmentDto {
  const doctor = appointment.doctor;
  return {
    code: appointment.code,
    status: appointment.status,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    patientName: appointment.patientName,
    patientPhone: appointment.patientPhone,
    cancelledAt: appointment.cancelledAt
      ? appointment.cancelledAt.toISOString()
      : null,
    cancelledBy: appointment.cancelledBy ?? null,
    canCancel:
      appointment.status === "confirmed" &&
      appointment.startsAt.getTime() >= now.getTime(),
    doctor: doctor
      ? {
          id: String(doctor._id),
          nameAr: doctor.nameAr,
          titleAr: doctor.titleAr,
          clinicName: doctor.clinicName,
          clinicAddress: doctor.clinicAddress,
          consultationFee: doctor.consultationFee,
        }
      : {
          id: "",
          nameAr: "",
          titleAr: "",
          clinicName: "",
          clinicAddress: "",
          consultationFee: 0,
        },
  };
}

function buildAppointmentFilter(
  filters: AdminAppointmentFilters,
): Record<string, unknown> {
  const filter: Record<string, unknown> = {};

  if (filters.status) {
    filter.status = filters.status;
  }
  if (filters.doctorId) {
    filter.doctor = new Types.ObjectId(filters.doctorId);
  }
  if (filters.date) {
    const dayStart = DateTime.fromISO(filters.date, {
      zone: CAIRO_ZONE,
    }).startOf("day");
    filter.startsAt = {
      $gte: dayStart.toUTC().toJSDate(),
      $lt: dayStart.plus({ days: 1 }).toUTC().toJSDate(),
    };
  }

  return filter;
}

export async function listAdminAppointments(
  filters: AdminAppointmentFilters,
  now: Date = new Date(),
): Promise<AdminAppointmentListResponse> {
  const filter = buildAppointmentFilter(filters);

  const [appointments, total] = await Promise.all([
    Appointment.find(filter)
      .populate<{ doctor: PopulatedDoctor | null }>(
        "doctor",
        "nameAr titleAr clinicName clinicAddress consultationFee",
      )
      .sort({ startsAt: -1, code: 1 })
      .skip((filters.page - 1) * filters.pageSize)
      .limit(filters.pageSize)
      .lean<AdminAppointmentLean[]>(),
    Appointment.countDocuments(filter),
  ]);

  return {
    items: appointments.map((appointment) =>
      mapAppointmentToDto(appointment, now),
    ),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
  };
}

export async function cancelAdminAppointment(
  code: string,
  now: Date = new Date(),
): Promise<AdminAppointmentDto> {
  const normalizedCode = code.trim().toUpperCase();

  const appointment = await Appointment.findOne({ code: normalizedCode })
    .populate<{ doctor: PopulatedDoctor | null }>(
      "doctor",
      "nameAr titleAr clinicName clinicAddress consultationFee",
    )
    .lean<AdminAppointmentLean | null>();

  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }

  if (appointment.status === "cancelled") {
    throw createConflictError("ALREADY_CANCELLED", ar.alreadyCancelled);
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: "confirmed" },
    {
      $set: {
        status: "cancelled",
        cancelledAt: now,
        cancelledBy: "admin",
      },
    },
    { returnDocument: "after" },
  ).lean<AdminAppointmentLean | null>();

  if (!updated) {
    throw createConflictError("ALREADY_CANCELLED", ar.alreadyCancelled);
  }

  return mapAppointmentToDto({ ...updated, doctor: appointment.doctor }, now);
}
