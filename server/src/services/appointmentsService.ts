import { DateTime } from "luxon";
import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import {
  Appointment,
  AppointmentStatus,
  CancelledBy,
  IAppointment,
  PaymentMethod,
  PaymentStatus,
} from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import { generateBookingCode } from "../utils/bookingCode.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
  isDuplicateKeyError,
} from "../utils/errors.js";
import {
  expireOverdueOnlineAppointments,
  initiateOnlineRefundForAppointment,
} from "./paymentsService.js";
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
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  checkedInAt: string | null;
  checkedInBy: string | null;
  canCancel: boolean;
  cancelledAt: string | null;
  cancelledBy: CancelledBy | null;
}

export interface GuestCredentials {
  code: string;
  phone: string;
}

export interface RescheduleInput {
  startsAt: string;
}

export interface BookAppointmentInput {
  doctorId: string;
  startsAt: string;
  patientName: string;
  patientPhone: string;
  paymentMethod: string;
  userId?: string;
}

interface DoctorSummary {
  _id: Types.ObjectId;
  nameAr: string;
  clinicName: string;
  clinicAddress: string;
}

type AppointmentRecord = Pick<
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
  | "cancelledAt"
  | "cancelledBy"
>;

type AppointmentWithDoctor = AppointmentRecord & {
  doctor: DoctorSummary;
  save: () => Promise<void>;
};

function toDoctorDto(doctor: DoctorSummary): AppointmentDoctorDto {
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

function assertNotCheckedIn(
  appointment: Pick<AppointmentRecord, "checkedInAt">,
): void {
  if (appointment.checkedInAt) {
    throw new AppError(
      422,
      "CANNOT_RESCHEDULE_AFTER_CHECKIN",
      ar.cannotRescheduleAfterCheckIn,
    );
  }
}

function assertRescheduleWindow(
  appointment: Pick<AppointmentRecord, "startsAt">,
  now: Date,
): void {
  if (appointment.startsAt.getTime() - now.getTime() < CANCEL_WINDOW_MS) {
    throw new AppError(
      422,
      "RESCHEDULE_WINDOW_PASSED",
      ar.rescheduleWindowPassed,
    );
  }
}

async function resolveRescheduleSlot(
  doctorId: Types.ObjectId,
  startsAtIso: string,
  now: Date,
): Promise<{ startsAt: Date; endsAt: Date }> {
  const startsAt = DateTime.fromISO(startsAtIso, { setZone: true });
  if (!startsAt.isValid) {
    throw createValidationError({ startsAt: ar.invalidSlot });
  }
  const doctor = await Doctor.findOne({ _id: doctorId, isActive: true }).select(
    "weeklySchedule timeOff",
  );
  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }
  const days = generateDoctorSlots(
    doctor.weeklySchedule,
    [],
    now,
    doctor.timeOff ?? [],
  );
  const startsAtMillis = startsAt.toMillis();
  const isGeneratedSlot = days.some((day) =>
    day.slots.some(
      (slot) => DateTime.fromISO(slot.startsAt).toMillis() === startsAtMillis,
    ),
  );
  if (!isGeneratedSlot) {
    throw createValidationError({ startsAt: ar.invalidSlot });
  }
  return {
    startsAt: startsAt.toUTC().toJSDate(),
    endsAt: new Date(startsAtMillis + SLOT_DURATION_MS),
  };
}

function validateGuestCredentials(credentials: GuestCredentials): void {
  const fields: Record<string, string> = {};
  if (!credentials.code.trim()) {
    fields.code = ar.appointmentNotFound;
  }
  if (!isValidPhone(credentials.phone)) {
    fields.phone = ar.invalidPhone;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }
}

async function findGuestAppointment(
  credentials: GuestCredentials,
): Promise<AppointmentWithDoctor> {
  validateGuestCredentials(credentials);
  const appointment = await Appointment.findOne({
    code: credentials.code.trim(),
    patientPhone: normalizePhone(credentials.phone),
  }).populate<{ doctor: DoctorSummary }>(
    "doctor",
    "nameAr clinicName clinicAddress",
  );

  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  return appointment as unknown as AppointmentWithDoctor;
}

async function cancelAppointment(
  appointment: AppointmentWithDoctor,
  cancelledBy: CancelledBy,
  now: Date,
): Promise<AppointmentDto> {
  if (cancelledBy !== "admin" && !canCancelAppointment(appointment, now)) {
    throw new AppError(422, "CANCEL_WINDOW_PASSED", ar.cancelWindowPassed);
  }

  if (appointment.status === "cancelled") {
    throw new AppError(409, "ALREADY_CANCELLED", ar.alreadyCancelled);
  }

  appointment.status = "cancelled";
  appointment.cancelledAt = now;
  appointment.cancelledBy = cancelledBy;

  if (
    appointment.paymentMethod === "online" &&
    appointment.paymentStatus === "paid"
  ) {
    appointment.paymentStatus = "refund_pending";
    await appointment.save();
    await initiateOnlineRefundForAppointment({
      appointmentId: String(appointment._id),
    });
  } else {
    await appointment.save();
  }

  return toAppointmentDto(appointment, toDoctorDto(appointment.doctor), now);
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
  appointment: AppointmentRecord,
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
    checkedInBy: appointment.checkedInBy
      ? String(appointment.checkedInBy)
      : null,
    canCancel: canCancelAppointment(appointment, now),
    cancelledAt: appointment.cancelledAt?.toISOString() ?? null,
    cancelledBy: appointment.cancelledBy ?? null,
  };
}

export async function bookAppointment(
  input: BookAppointmentInput,
): Promise<{ appointment: AppointmentDto; canCancel: boolean }> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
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
  }).select("weeklySchedule timeOff nameAr clinicName clinicAddress");
  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const days = generateDoctorSlots(
    doctor.weeklySchedule,
    [],
    now,
    doctor.timeOff ?? [],
  );
  const startsAtMillis = startsAt.toMillis();
  const isGeneratedSlot = days.some((day) =>
    day.slots.some(
      (slot) => DateTime.fromISO(slot.startsAt).toMillis() === startsAtMillis,
    ),
  );
  if (!isGeneratedSlot) {
    throw createValidationError({ startsAt: ar.invalidSlot });
  }

  const doctorDto = toDoctorDto(doctor);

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

  throw new AppError(500, "CODE_GENERATION_FAILED", ar.codeGenerationFailed);
}

export async function cancelGuestAppointment(
  credentials: GuestCredentials,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointment = await findGuestAppointment(credentials);
  return cancelAppointment(appointment, "guest", now);
}

export async function rescheduleGuestAppointment(
  credentials: GuestCredentials,
  input: RescheduleInput,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointment = await findGuestAppointment(credentials);
  if (appointment.status !== "confirmed") {
    throw new AppError(409, "ALREADY_CANCELLED", ar.alreadyCancelled);
  }
  assertNotCheckedIn(appointment);
  assertRescheduleWindow(appointment, now);
  const slot = await resolveRescheduleSlot(
    appointment.doctor._id,
    input.startsAt,
    now,
  );
  appointment.startsAt = slot.startsAt;
  appointment.endsAt = slot.endsAt;
  try {
    await appointment.save();
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(409, "SLOT_TAKEN", ar.slotTaken);
    }
    throw err;
  }
  return toAppointmentDto(appointment, toDoctorDto(appointment.doctor), now);
}

export async function rescheduleAppointmentById(
  id: string,
  input: RescheduleInput,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  if (!isValidObjectId(id)) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  const appointment = await Appointment.findById(id).populate<{
    doctor: DoctorSummary;
  }>("doctor", "nameAr clinicName clinicAddress");
  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  const appt = appointment as unknown as AppointmentWithDoctor;
  if (appt.status !== "confirmed") {
    throw new AppError(409, "ALREADY_CANCELLED", ar.alreadyCancelled);
  }
  assertNotCheckedIn(appt);
  assertRescheduleWindow(appt, now);
  const slot = await resolveRescheduleSlot(
    appt.doctor._id,
    input.startsAt,
    now,
  );
  appt.startsAt = slot.startsAt;
  appt.endsAt = slot.endsAt;
  try {
    await appt.save();
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(409, "SLOT_TAKEN", ar.slotTaken);
    }
    throw err;
  }
  return toAppointmentDto(appt, toDoctorDto(appt.doctor), now);
}

export async function markAppointmentNoShowById(
  id: string,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  if (!isValidObjectId(id)) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  const appointment = await Appointment.findById(id).populate<{
    doctor: DoctorSummary;
  }>("doctor", "nameAr clinicName clinicAddress");
  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  const appt = appointment as unknown as AppointmentWithDoctor;
  if (appt.status !== "confirmed") {
    throw new AppError(409, "CANNOT_MARK_NO_SHOW", ar.cannotMarkNoShow);
  }
  if (appt.checkedInAt) {
    throw new AppError(409, "CANNOT_MARK_NO_SHOW", ar.cannotMarkNoShow);
  }
  appt.status = "no_show";
  await appt.save();
  return toAppointmentDto(appt, toDoctorDto(appt.doctor), now);
}

export async function markGuestAppointmentNoShow(
  credentials: GuestCredentials,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointment = await findGuestAppointment(credentials);
  if (appointment.status !== "confirmed") {
    throw new AppError(409, "CANNOT_MARK_NO_SHOW", ar.cannotMarkNoShow);
  }
  if (appointment.checkedInAt) {
    throw new AppError(409, "CANNOT_MARK_NO_SHOW", ar.cannotMarkNoShow);
  }
  appointment.status = "no_show";
  await appointment.save();
  return toAppointmentDto(appointment, toDoctorDto(appointment.doctor), now);
}
export async function lookupAppointment(
  credentials: GuestCredentials,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointment = await findGuestAppointment(credentials);
  return toAppointmentDto(appointment, toDoctorDto(appointment.doctor), now);
}

export async function rescheduleAppointmentByCredentials(
  credentials: GuestCredentials,
  input: RescheduleInput,
): Promise<AppointmentDto> {
  return rescheduleGuestAppointment(credentials, input);
}

export async function markNoShowByCredentials(
  credentials: GuestCredentials,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointment = await findGuestAppointment(credentials);
  if (appointment.status !== "confirmed" || appointment.checkedInAt) {
    throw new AppError(409, "CANNOT_MARK_NO_SHOW", ar.cannotMarkNoShow);
  }
  appointment.status = "no_show";
  await appointment.save();
  return toAppointmentDto(appointment, toDoctorDto(appointment.doctor), now);
}

export async function cancelMyAppointment(
  code: string,
  userId: string,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointment = await Appointment.findOne({
    code: code.trim(),
  }).populate<{ doctor: DoctorSummary }>(
    "doctor",
    "nameAr clinicName clinicAddress",
  );

  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  if (String(appointment.user) !== userId) {
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }

  return cancelAppointment(
    appointment as unknown as AppointmentWithDoctor,
    "patient",
    now,
  );
}

export async function cancelAppointmentAsAdmin(
  appointmentId: string,
): Promise<AppointmentDto> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  if (!isValidObjectId(appointmentId)) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  const appointment = await Appointment.findById(appointmentId).populate<{
    doctor: DoctorSummary;
  }>("doctor", "nameAr clinicName clinicAddress");
  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  return cancelAppointment(
    appointment as unknown as AppointmentWithDoctor,
    "admin",
    now,
  );
}

export async function listMyAppointments(
  userId: string,
): Promise<{ upcoming: AppointmentDto[]; past: AppointmentDto[] }> {
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointments = await Appointment.find({ user: userId }).populate<{
    doctor: DoctorSummary;
  }>("doctor", "nameAr clinicName clinicAddress");
  const mapped = appointments.map((appointment) => {
    const record = appointment as unknown as AppointmentWithDoctor;
    return toAppointmentDto(record, toDoctorDto(record.doctor), now);
  });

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
