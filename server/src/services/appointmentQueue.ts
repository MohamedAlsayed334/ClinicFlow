import { DateTime } from "luxon";
import { Types } from "mongoose";
import { clinic } from "../content/clinic.js";
import {
  AppointmentStatus,
  IAppointment,
  PaymentMethod,
  PaymentStatus,
} from "../models/Appointment.js";

export const CAIRO_ZONE = "Africa/Cairo";

export interface QueueDoctorSummary {
  _id: Types.ObjectId;
  nameAr: string;
  consultationFee: number;
}

export interface QueueBookedBy {
  name: string;
}

export type QueueAppointmentRecord = Pick<
  IAppointment,
  | "_id"
  | "code"
  | "patientName"
  | "patientPhone"
  | "startsAt"
  | "endsAt"
  | "status"
  | "paymentMethod"
  | "paymentStatus"
  | "checkedInAt"
  | "checkedInBy"
> & { doctor: QueueDoctorSummary; bookedBy?: QueueBookedBy | null };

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
  bookedByName: string | null;
  doctor: QueueDoctorDto;
}

export const QUEUE_DOCTOR_FIELDS = "nameAr consultationFee";

export function cairoDayBounds(now: Date): {
  todayStart: Date;
  tomorrowStart: Date;
} {
  const startOfToday = DateTime.fromJSDate(now)
    .setZone(CAIRO_ZONE)
    .startOf("day");
  return {
    todayStart: startOfToday.toUTC().toJSDate(),
    tomorrowStart: startOfToday.plus({ days: 1 }).toUTC().toJSDate(),
  };
}

export function toQueueDoctorDto(doctor: QueueDoctorSummary): QueueDoctorDto {
  return {
    id: String(doctor._id),
    nameAr: doctor.nameAr,
    clinicName: clinic.nameAr,
    clinicAddress: clinic.addressAr,
    consultationFee: doctor.consultationFee,
  };
}

export function toQueueAppointmentDto(
  appointment: QueueAppointmentRecord,
): QueueAppointmentDto {
  return {
    id: String(appointment._id),
    code: appointment.code,
    patientName: appointment.patientName,
    patientPhone: appointment.patientPhone,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    status: appointment.status,
    paymentMethod: appointment.paymentMethod,
    paymentStatus: appointment.paymentStatus,
    checkedInAt: appointment.checkedInAt?.toISOString() ?? null,
    checkedInBy: appointment.checkedInBy
      ? String(appointment.checkedInBy)
      : null,
    bookedByName: appointment.bookedBy?.name ?? null,
    doctor: toQueueDoctorDto(appointment.doctor),
  };
}

export function splitAppointmentQueue(
  appointments: QueueAppointmentRecord[],
  now: Date,
): { today: QueueAppointmentDto[]; upcoming: QueueAppointmentDto[] } {
  const { todayStart, tomorrowStart } = cairoDayBounds(now);
  const sorted = [...appointments].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );
  const today = sorted.filter(
    (appointment) =>
      appointment.startsAt >= todayStart &&
      appointment.startsAt < tomorrowStart,
  );
  const upcoming = sorted.filter(
    (appointment) => appointment.startsAt >= tomorrowStart,
  );
  return {
    today: today.map(toQueueAppointmentDto),
    upcoming: upcoming.map(toQueueAppointmentDto),
  };
}
