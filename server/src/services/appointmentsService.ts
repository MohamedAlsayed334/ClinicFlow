import { DateTime } from "luxon";
import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import {
  IAppointment,
  Appointment,
  PaymentMethod,
} from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import { generateBookingCode } from "../utils/bookingCode.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
  isDuplicateKeyError,
} from "../utils/errors.js";
import { generateDoctorSlots } from "./slotGenerator.js";
import {
  isValidName,
  isValidObjectId,
  isValidPhone,
  normalizeName,
  normalizePhone,
} from "../utils/validation.js";

const SLOT_DURATION_MS = 30 * 60 * 1000;
const CANCEL_WINDOW_MS = 3 * 60 * 60 * 1000;
const CODE_RETRIES = 5;

export interface AppointmentDoctorDto {
  id: string;
  nameAr: string;
  clinicName: string;
  clinicAddress: string;
}

export interface AppointmentDto {
  id: string;
  code: string;
  doctor: AppointmentDoctorDto;
  patientName: string;
  patientPhone: string;
  startsAt: string;
  endsAt: string;
  status: "confirmed" | "cancelled";
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  checkedInAt: string | null;
  canCancel: boolean;
  cancelledAt: string | null;
  cancelledBy: string | null;
}

export interface BookAppointmentInput {
  doctorId: string;
  startsAt: string;
  patientName: string;
  patientPhone: string;
  paymentMethod: string;
  userId?: string;
}

type PopulatedAppointmentDoctor = AppointmentDoctorDto & {
  _id: Types.ObjectId;
};

function toDoctorDto(doctor: PopulatedAppointmentDoctor): AppointmentDoctorDto {
  return {
    id: String(doctor._id),
    nameAr: doctor.nameAr,
    clinicName: doctor.clinicName,
    clinicAddress: doctor.clinicAddress,
  };
}

function hasKeyPattern(err: unknown, keys: string[]): boolean {
  if (!isDuplicateKeyError(err)) {
    return false;
  }
  const pattern = (err as { keyPattern?: Record<string, unknown> }).keyPattern;
  return !!pattern && keys.every((key) => key in pattern);
}

export function canCancelAppointment(
  appointment: Pick<IAppointment, "status" | "startsAt">,
  now: Date = new Date(),
): boolean {
  return (
    appointment.status === "confirmed" &&
    appointment.startsAt.getTime() - now.getTime() >= CANCEL_WINDOW_MS
  );
}

export function toAppointmentDto(
  appointment: IAppointment,
  doctor: AppointmentDoctorDto,
  now: Date = new Date(),
): AppointmentDto {
  return {
    id: String(appointment._id),
    code: appointment.code,
    doctor,
    patientName: appointment.patientName,
    patientPhone: appointment.patientPhone,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    status: appointment.status,
    paymentMethod: appointment.paymentMethod,
    paymentStatus: appointment.paymentStatus,
    checkedInAt: appointment.checkedInAt?.toISOString() ?? null,
    canCancel: canCancelAppointment(appointment, now),
    cancelledAt: appointment.cancelledAt?.toISOString() ?? null,
    cancelledBy: appointment.cancelledBy ?? null,
  };
}

export async function bookAppointment(
  input: BookAppointmentInput,
  now: Date = new Date(),
): Promise<{ appointment: AppointmentDto; canCancel: boolean }> {
  const fields: Record<string, string> = {};
  if (!isValidObjectId(input.doctorId)) {
    fields.doctorId = ar.doctorNotFound;
  }
  if (!isValidName(input.patientName)) {
    fields.patientName = ar.invalidName;
  }
  if (!isValidPhone(input.patientPhone)) {
    fields.patientPhone = ar.invalidPhone;
  }
  if (input.paymentMethod !== "cash" && input.paymentMethod !== "online") {
    fields.paymentMethod = ar.invalidPaymentMethod;
  }
  const startsAt = DateTime.fromISO(input.startsAt, { setZone: true });
  if (!startsAt.isValid) {
    fields.startsAt = ar.invalidSlot;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  const doctor = await Doctor.findOne({
    _id: input.doctorId,
    isActive: true,
  }).select("weeklySchedule nameAr clinicName clinicAddress");
  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const days = generateDoctorSlots(doctor.weeklySchedule, [], now);
  const startsAtMillis = startsAt.toMillis();
  const isGeneratedSlot = days.some((day) =>
    day.slots.some(
      (slot) => DateTime.fromISO(slot.startsAt).toMillis() === startsAtMillis,
    ),
  );
  if (!isGeneratedSlot) {
    throw createValidationError({ startsAt: ar.invalidSlot });
  }

  const doctorDto: AppointmentDoctorDto = {
    id: String(doctor._id),
    nameAr: doctor.nameAr,
    clinicName: doctor.clinicName,
    clinicAddress: doctor.clinicAddress,
  };

  for (let attempt = 0; attempt < CODE_RETRIES; attempt += 1) {
    try {
      const appointment = await Appointment.create({
        code: generateBookingCode(),
        doctor: doctor._id,
        user: input.userId ? new Types.ObjectId(input.userId) : undefined,
        patientName: normalizeName(input.patientName),
        patientPhone: normalizePhone(input.patientPhone),
        startsAt: startsAt.toUTC().toJSDate(),
        endsAt: new Date(startsAtMillis + SLOT_DURATION_MS),
        status: "confirmed",
        paymentMethod: input.paymentMethod as PaymentMethod,
        paymentStatus: "pending",
      });
      const dto = toAppointmentDto(appointment, doctorDto, now);
      return { appointment: dto, canCancel: dto.canCancel };
    } catch (err) {
      if (hasKeyPattern(err, ["doctor", "startsAt"])) {
        throw new AppError(409, "SLOT_TAKEN", ar.slotTaken);
      }
      if (!hasKeyPattern(err, ["code"]) || attempt === CODE_RETRIES - 1) {
        throw err;
      }
    }
  }

  throw new Error("Unable to generate a unique booking code");
}

export async function cancelGuestAppointment(
  code: string,
  phone: string,
  now: Date = new Date(),
): Promise<AppointmentDto> {
  const fields: Record<string, string> = {};
  if (!code.trim()) {
    fields.code = ar.appointmentNotFound;
  }
  if (!phone.trim()) {
    fields.phone = ar.invalidPhone;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  const appointment = await Appointment.findOne({
    code: code.trim(),
    patientPhone: normalizePhone(phone),
  }).populate<{ doctor: PopulatedAppointmentDoctor }>(
    "doctor",
    "nameAr clinicName clinicAddress",
  );

  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  if (!canCancelAppointment(appointment, now)) {
    throw new AppError(422, "CANCEL_WINDOW_PASSED", ar.cancelWindowPassed);
  }

  appointment.status = "cancelled";
  appointment.cancelledAt = now;
  appointment.cancelledBy = "guest";
  await appointment.save();

  return toAppointmentDto(
    appointment as unknown as IAppointment,
    toDoctorDto(appointment.doctor),
    now,
  );
}

export async function lookupAppointment(
  code: string,
  phone: string,
  now: Date = new Date(),
): Promise<AppointmentDto> {
  const fields: Record<string, string> = {};
  if (!code.trim()) {
    fields.code = ar.appointmentNotFound;
  }
  if (!phone.trim()) {
    fields.phone = ar.invalidPhone;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  const appointment = await Appointment.findOne({
    code: code.trim(),
    patientPhone: normalizePhone(phone),
  })
    .populate<{ doctor: PopulatedAppointmentDoctor }>(
      "doctor",
      "nameAr clinicName clinicAddress",
    )
    .lean();

  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }

  return toAppointmentDto(
    appointment as unknown as IAppointment,
    toDoctorDto(appointment.doctor),
    now,
  );
}

export async function cancelMyAppointment(
  code: string,
  userId: string,
  now: Date = new Date(),
): Promise<AppointmentDto> {
  const appointment = await Appointment.findOne({
    code: code.trim(),
  }).populate<{
    doctor: PopulatedAppointmentDoctor;
  }>("doctor", "nameAr clinicName clinicAddress");

  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  if (String(appointment.user) !== userId) {
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }
  if (!canCancelAppointment(appointment, now)) {
    throw new AppError(422, "CANCEL_WINDOW_PASSED", ar.cancelWindowPassed);
  }

  appointment.status = "cancelled";
  appointment.cancelledAt = now;
  appointment.cancelledBy = "patient";
  await appointment.save();

  return toAppointmentDto(
    appointment as unknown as IAppointment,
    toDoctorDto(appointment.doctor),
    now,
  );
}

export async function listMyAppointments(
  userId: string,
  now: Date = new Date(),
): Promise<{ upcoming: AppointmentDto[]; past: AppointmentDto[] }> {
  const appointments = await Appointment.find({ user: userId })
    .populate<{ doctor: PopulatedAppointmentDoctor }>(
      "doctor",
      "nameAr clinicName clinicAddress",
    )
    .lean();

  const mapped = appointments.map((appointment) =>
    toAppointmentDto(
      appointment as unknown as IAppointment,
      toDoctorDto(appointment.doctor),
      now,
    ),
  );

  const upcoming = mapped
    .filter(
      (appointment) =>
        appointment.status === "confirmed" &&
        new Date(appointment.startsAt).getTime() >= now.getTime(),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = mapped
    .filter(
      (appointment) =>
        appointment.status !== "confirmed" ||
        new Date(appointment.startsAt).getTime() < now.getTime(),
    )
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  return { upcoming, past };
}
