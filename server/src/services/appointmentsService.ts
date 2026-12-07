import crypto from "crypto";
import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import {
  Appointment,
  AppointmentStatus,
  CancelledBy,
  IAppointment,
} from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import {
  AppError,
  createConflictError,
  createForbiddenError,
  createNotFoundError,
  createUnprocessableError,
  createValidationError,
} from "../utils/errors.js";
import { normalizeName, normalizePhone } from "../utils/validation.js";
import { generateDoctorSlots } from "./slotGenerator.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const MAX_CODE_RETRIES = 5;
const SLOT_DURATION_MS = 30 * 60 * 1000;
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

export interface AppointmentDoctorDto {
  id: string;
  nameAr: string;
  titleAr: string;
  clinicName: string;
  clinicAddress: string;
  consultationFee: number;
}

export interface AppointmentDto {
  code: string;
  status: AppointmentStatus;
  startsAt: string;
  endsAt: string;
  patientName: string;
  patientPhone: string;
  doctor: AppointmentDoctorDto;
  canCancel: boolean;
}

export interface CreateAppointmentInput {
  doctorId: string;
  startsAt: Date;
  patientName: string;
  patientPhone: string;
  userId?: string;
}

export interface UserAppointmentsDto {
  upcoming: AppointmentDto[];
  past: AppointmentDto[];
}

interface PopulatedDoctor {
  _id: Types.ObjectId;
  nameAr: string;
  titleAr: string;
  clinicName: string;
  clinicAddress: string;
  consultationFee: number;
}

interface PopulatedAppointmentLean {
  _id: Types.ObjectId;
  code: string;
  doctor: PopulatedDoctor | null;
  user?: Types.ObjectId;
  patientName: string;
  patientPhone: string;
  startsAt: Date;
  endsAt: Date;
  status: AppointmentStatus;
}

interface MongoDuplicateInfo {
  code?: number;
  keyPattern?: Record<string, unknown>;
  message?: string;
  cause?: unknown;
}

function generateBookingCode(): string {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

function extractDuplicateInfo(err: unknown): MongoDuplicateInfo | null {
  if (typeof err !== "object" || err === null) {
    return null;
  }
  const info = err as MongoDuplicateInfo;
  if (info.code === 11000) {
    return info;
  }
  if (info.cause) {
    return extractDuplicateInfo(info.cause);
  }
  return null;
}

function isSlotDuplicateError(info: MongoDuplicateInfo): boolean {
  if (info.keyPattern) {
    return "doctor" in info.keyPattern || "startsAt" in info.keyPattern;
  }
  return Boolean(info.message && info.message.includes("doctor_1_startsAt_1"));
}

function isCodeDuplicateError(info: MongoDuplicateInfo): boolean {
  if (info.keyPattern) {
    return "code" in info.keyPattern;
  }
  return Boolean(info.message && info.message.includes("code_1"));
}

function computeCanCancel(
  status: AppointmentStatus,
  startsAt: Date,
  now: Date,
): boolean {
  if (status !== "confirmed") {
    return false;
  }
  return startsAt.getTime() - now.getTime() >= THREE_HOURS_MS;
}

function mapAppointmentToDto(
  appointment: Pick<
    IAppointment,
    "code" | "status" | "startsAt" | "endsAt" | "patientName" | "patientPhone"
  >,
  doctor: PopulatedDoctor,
  now: Date,
): AppointmentDto {
  return {
    code: appointment.code,
    status: appointment.status,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    patientName: appointment.patientName,
    patientPhone: appointment.patientPhone,
    doctor: {
      id: String(doctor._id),
      nameAr: doctor.nameAr,
      titleAr: doctor.titleAr,
      clinicName: doctor.clinicName,
      clinicAddress: doctor.clinicAddress,
      consultationFee: doctor.consultationFee,
    },
    canCancel: computeCanCancel(appointment.status, appointment.startsAt, now),
  };
}

async function cancelConfirmedAppointment(
  appointment: PopulatedAppointmentLean & { doctor: PopulatedDoctor },
  cancelledBy: Extract<CancelledBy, "patient" | "guest">,
  now: Date,
): Promise<AppointmentDto> {
  if (appointment.status === "cancelled") {
    throw createConflictError("ALREADY_CANCELLED", ar.alreadyCancelled);
  }
  if (appointment.startsAt.getTime() - now.getTime() < THREE_HOURS_MS) {
    throw createUnprocessableError(
      "CANCEL_WINDOW_PASSED",
      ar.cancelWindowPassed,
    );
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: "confirmed" },
    {
      $set: {
        status: "cancelled",
        cancelledAt: now,
        cancelledBy,
      },
    },
    { returnDocument: "after" },
  ).lean();

  if (!updated) {
    throw createConflictError("ALREADY_CANCELLED", ar.alreadyCancelled);
  }

  return mapAppointmentToDto(updated, appointment.doctor, now);
}

export async function createAppointment(
  input: CreateAppointmentInput,
  now: Date = new Date(),
): Promise<AppointmentDto> {
  const doctor = await Doctor.findOne({ _id: input.doctorId, isActive: true })
    .select(
      "nameAr titleAr clinicName clinicAddress consultationFee weeklySchedule",
    )
    .lean();

  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const startsAtMillis = input.startsAt.getTime();
  const days = generateDoctorSlots(doctor.weeklySchedule, [], now);
  const isExactGeneratedSlot =
    startsAtMillis >= now.getTime() &&
    days.some((day) =>
      day.slots.some(
        (slot) => new Date(slot.startsAt).getTime() === startsAtMillis,
      ),
    );

  if (!isExactGeneratedSlot) {
    throw createValidationError({ startsAt: ar.slotNotAvailable });
  }

  const endsAt = new Date(startsAtMillis + SLOT_DURATION_MS);
  const patientName = normalizeName(input.patientName);
  const patientPhone = normalizePhone(input.patientPhone);

  for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt += 1) {
    const code = generateBookingCode();
    try {
      const created = await Appointment.create({
        code,
        doctor: doctor._id,
        user: input.userId ? new Types.ObjectId(input.userId) : undefined,
        patientName,
        patientPhone,
        startsAt: input.startsAt,
        endsAt,
        status: "confirmed",
      });

      return mapAppointmentToDto(created, doctor, now);
    } catch (err: unknown) {
      const dupInfo = extractDuplicateInfo(err);
      if (!dupInfo) {
        throw err;
      }
      if (isSlotDuplicateError(dupInfo)) {
        throw createConflictError("SLOT_TAKEN", ar.slotTaken);
      }
      if (isCodeDuplicateError(dupInfo)) {
        if (attempt < MAX_CODE_RETRIES - 1) {
          continue;
        }
        break;
      }
      throw err;
    }
  }

  throw new AppError(500, "INTERNAL_ERROR", ar.internalError);
}

export async function lookupAppointment(
  code: string,
  phone: string,
  now: Date = new Date(),
): Promise<AppointmentDto> {
  const normalizedCode = code.trim().toUpperCase();
  const normalizedPhone = normalizePhone(phone);

  const appointment = await Appointment.findOne({
    code: normalizedCode,
    patientPhone: normalizedPhone,
  })
    .populate<{ doctor: PopulatedDoctor | null }>(
      "doctor",
      "nameAr titleAr clinicName clinicAddress consultationFee",
    )
    .lean<PopulatedAppointmentLean | null>();

  if (!appointment || !appointment.doctor) {
    throw createNotFoundError(ar.appointmentNotFound);
  }

  return mapAppointmentToDto(appointment, appointment.doctor, now);
}

export async function cancelGuestAppointment(
  code: string,
  phone: string,
  now: Date = new Date(),
): Promise<AppointmentDto> {
  const normalizedCode = code.trim().toUpperCase();
  const normalizedPhone = normalizePhone(phone);

  const appointment = await Appointment.findOne({
    code: normalizedCode,
    patientPhone: normalizedPhone,
  })
    .populate<{ doctor: PopulatedDoctor | null }>(
      "doctor",
      "nameAr titleAr clinicName clinicAddress consultationFee",
    )
    .lean<PopulatedAppointmentLean | null>();

  if (!appointment || !appointment.doctor) {
    throw createNotFoundError(ar.appointmentNotFound);
  }

  return cancelConfirmedAppointment(
    { ...appointment, doctor: appointment.doctor },
    "guest",
    now,
  );
}

export async function listUserAppointments(
  userId: string,
  now: Date = new Date(),
): Promise<UserAppointmentsDto> {
  const appointments = await Appointment.find({
    user: new Types.ObjectId(userId),
  })
    .populate<{ doctor: PopulatedDoctor | null }>(
      "doctor",
      "nameAr titleAr clinicName clinicAddress consultationFee",
    )
    .lean<PopulatedAppointmentLean[]>();

  const nowMillis = now.getTime();
  const upcomingDocs: (PopulatedAppointmentLean & {
    doctor: PopulatedDoctor;
  })[] = [];
  const pastDocs: (PopulatedAppointmentLean & {
    doctor: PopulatedDoctor;
  })[] = [];

  for (const appt of appointments) {
    if (!appt.doctor) {
      continue;
    }
    const populated = { ...appt, doctor: appt.doctor };
    if (appt.startsAt.getTime() >= nowMillis) {
      upcomingDocs.push(populated);
    } else {
      pastDocs.push(populated);
    }
  }

  upcomingDocs.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  pastDocs.sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());

  return {
    upcoming: upcomingDocs.map((appt) =>
      mapAppointmentToDto(appt, appt.doctor, now),
    ),
    past: pastDocs.map((appt) => mapAppointmentToDto(appt, appt.doctor, now)),
  };
}

export async function cancelUserAppointment(
  code: string,
  userId: string,
  now: Date = new Date(),
): Promise<AppointmentDto> {
  const normalizedCode = code.trim().toUpperCase();

  const appointment = await Appointment.findOne({ code: normalizedCode })
    .populate<{ doctor: PopulatedDoctor | null }>(
      "doctor",
      "nameAr titleAr clinicName clinicAddress consultationFee",
    )
    .lean<PopulatedAppointmentLean | null>();

  if (!appointment || !appointment.doctor) {
    throw createNotFoundError(ar.appointmentNotFound);
  }

  if (!appointment.user || String(appointment.user) !== userId) {
    throw createForbiddenError(ar.forbidden);
  }

  return cancelConfirmedAppointment(
    { ...appointment, doctor: appointment.doctor },
    "patient",
    now,
  );
}
