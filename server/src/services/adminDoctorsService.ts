import { DateTime } from "luxon";
import { HydratedDocument, Types } from "mongoose";
import { ar } from "../content/ar.js";
import { Appointment } from "../models/Appointment.js";
import {
  Doctor,
  IDoctor,
  ITimeOffEntry,
  IWeeklyScheduleEntry,
} from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import { User } from "../models/User.js";
import { Visit } from "../models/Visit.js";
import { resolveDoctorImageUrl } from "../utils/doctorImage.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
} from "../utils/errors.js";
import { isValidObjectId } from "../utils/validation.js";

const TIME_PATTERN = /^([01]\d|2[0-3]):(00|30)$/;
const MAX_CONSULTATION_FEE = 100_000;
const MAX_SCHEDULE_ENTRIES = 7;
const MAX_BIO_LENGTH = 1000;
const MAX_TEXT_LIST_ITEMS = 20;
const MAX_TEXT_LIST_ITEM_LENGTH = 80;

export interface AdminDoctorDto {
  id: string;
  nameAr: string;
  titleAr: string;
  specialty: { id: string; nameAr: string } | null;
  yearsOfExperience: number;
  consultationFee: number;
  bioAr: string;
  servicesAr: string[];
  languagesAr: string[];
  imageUrl: string | null;
  weeklySchedule: IWeeklyScheduleEntry[];
  timeOff: ITimeOffEntry[];
  isActive: boolean;
  hasAccount: boolean;
  createdAt: string;
}

interface PopulatedRef {
  _id: Types.ObjectId;
  nameAr: string;
}

interface DoctorLeanRecord {
  _id: Types.ObjectId;
  nameAr: string;
  titleAr: string;
  userId?: Types.ObjectId | null;
  specialty: PopulatedRef | null;
  yearsOfExperience: number;
  consultationFee: number;
  bioAr?: string;
  servicesAr?: string[];
  languagesAr?: string[];
  imageReference?: string | null;
  weeklySchedule: IWeeklyScheduleEntry[];
  timeOff?: ITimeOffEntry[];
  isActive: boolean;
  createdAt?: Date;
}

function readText(
  value: unknown,
  min: number,
  max: number,
): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    return undefined;
  }
  return trimmed;
}

function readNumberInRange(
  value: unknown,
  min: number,
  max: number,
  integer: boolean,
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  if (integer && !Number.isInteger(value)) {
    return undefined;
  }
  if (value < min || value > max) {
    return undefined;
  }
  return value;
}

function readBio(
  value: unknown,
  fields: Record<string, string>,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    fields.bioAr = ar.invalidBio;
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_BIO_LENGTH) {
    fields.bioAr = ar.invalidBio;
    return undefined;
  }
  return trimmed;
}

function readTextList(
  value: unknown,
  fields: Record<string, string>,
  key: "servicesAr" | "languagesAr",
  message: string,
): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value) || value.length > MAX_TEXT_LIST_ITEMS) {
    fields[key] = message;
    return undefined;
  }
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") {
      fields[key] = message;
      return undefined;
    }
    const trimmed = entry.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.length > MAX_TEXT_LIST_ITEM_LENGTH) {
      fields[key] = message;
      return undefined;
    }
    if (!items.includes(trimmed)) {
      items.push(trimmed);
    }
  }
  return items;
}

function readImageReference(
  value: unknown,
  fields: Record<string, string>,
): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  if (typeof value !== "string") {
    fields.imageReference = ar.invalidImageReference;
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (!resolveDoctorImageUrl(trimmed)) {
    fields.imageReference = ar.invalidImageReference;
    return undefined;
  }
  return trimmed;
}

function sortSchedule(
  schedule: ReadonlyArray<IWeeklyScheduleEntry>,
): IWeeklyScheduleEntry[] {
  return [...schedule]
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    .map((entry) => ({
      dayOfWeek: entry.dayOfWeek,
      startTime: entry.startTime,
      endTime: entry.endTime,
    }));
}

function sortTimeOff(timeOff: ReadonlyArray<ITimeOffEntry>): ITimeOffEntry[] {
  return [...timeOff]
    .map((e) => ({ startDate: e.startDate, endDate: e.endDate }))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

function toAdminDoctorDto(doctor: DoctorLeanRecord): AdminDoctorDto {
  return {
    id: String(doctor._id),
    nameAr: doctor.nameAr,
    titleAr: doctor.titleAr,
    specialty: doctor.specialty
      ? {
          id: String(doctor.specialty._id),
          nameAr: doctor.specialty.nameAr,
        }
      : null,
    yearsOfExperience: doctor.yearsOfExperience,
    consultationFee: doctor.consultationFee,
    bioAr: doctor.bioAr ?? "",
    servicesAr: doctor.servicesAr ?? [],
    languagesAr: doctor.languagesAr ?? [],
    imageUrl: doctor.imageReference
      ? `/api/doctors/${String(doctor._id)}/image`
      : null,
    weeklySchedule: sortSchedule(doctor.weeklySchedule ?? []),
    timeOff: sortTimeOff(doctor.timeOff ?? []),
    isActive: doctor.isActive,
    hasAccount: Boolean(doctor.userId),
    createdAt: (doctor.createdAt ?? new Date()).toISOString(),
  };
}

function parseWeeklySchedule(
  raw: unknown,
  fields: Record<string, string>,
): IWeeklyScheduleEntry[] {
  if (raw === undefined) {
    return [];
  }
  if (!Array.isArray(raw) || raw.length > MAX_SCHEDULE_ENTRIES) {
    fields.weeklySchedule = ar.invalidSchedule;
    return [];
  }

  const parsed: IWeeklyScheduleEntry[] = [];
  const seenDays = new Set<number>();

  raw.forEach((entry, index) => {
    if (typeof entry !== "object" || entry === null) {
      fields[`weeklySchedule[${index}]`] = ar.invalidScheduleEntry;
      return;
    }
    const record = entry as Record<string, unknown>;
    const dayOfWeek = record.dayOfWeek;
    if (
      typeof dayOfWeek !== "number" ||
      !Number.isInteger(dayOfWeek) ||
      dayOfWeek < 0 ||
      dayOfWeek > 6
    ) {
      fields[`weeklySchedule[${index}].dayOfWeek`] = ar.invalidScheduleDay;
      return;
    }
    if (seenDays.has(dayOfWeek)) {
      fields[`weeklySchedule[${index}].dayOfWeek`] = ar.duplicateScheduleDay;
      return;
    }
    seenDays.add(dayOfWeek);

    const startTime = record.startTime;
    const endTime = record.endTime;
    if (typeof startTime !== "string" || !TIME_PATTERN.test(startTime)) {
      fields[`weeklySchedule[${index}].startTime`] = ar.invalidScheduleTime;
      return;
    }
    if (typeof endTime !== "string" || !TIME_PATTERN.test(endTime)) {
      fields[`weeklySchedule[${index}].endTime`] = ar.invalidScheduleTime;
      return;
    }
    if (startTime >= endTime) {
      fields[`weeklySchedule[${index}].endTime`] = ar.invalidScheduleRange;
      return;
    }

    parsed.push({ dayOfWeek, startTime, endTime });
  });

  return sortSchedule(parsed);
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseTimeOff(
  raw: unknown,
  fields: Record<string, string>,
): ITimeOffEntry[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    fields.timeOff = ar.invalidTimeOff;
    return [];
  }
  const parsed: ITimeOffEntry[] = [];
  raw.forEach((entry, index) => {
    if (typeof entry !== "object" || entry === null) {
      fields[`timeOff[${index}]`] = ar.invalidTimeOffEntry;
      return;
    }
    const r = entry as Record<string, unknown>;
    const startDate = typeof r.startDate === "string" ? r.startDate : "";
    const endDate = typeof r.endDate === "string" ? r.endDate : "";
    if (!DATE_PATTERN.test(startDate) || !DateTime.fromISO(startDate).isValid) {
      fields[`timeOff[${index}].startDate`] = ar.invalidTimeOffDate;
      return;
    }
    if (!DATE_PATTERN.test(endDate) || !DateTime.fromISO(endDate).isValid) {
      fields[`timeOff[${index}].endDate`] = ar.invalidTimeOffDate;
      return;
    }
    if (endDate < startDate) {
      fields[`timeOff[${index}].endDate`] = ar.invalidTimeOffRange;
      return;
    }
    parsed.push({ startDate, endDate });
  });
  return sortTimeOff(parsed);
}

async function assertNoConfirmedAppointmentsInTimeOff(
  doctorId: Types.ObjectId,
  timeOff: ReadonlyArray<ITimeOffEntry>,
): Promise<void> {
  for (const range of timeOff) {
    const start = DateTime.fromISO(range.startDate, {
      zone: "Africa/Cairo",
    }).startOf("day");
    const end = DateTime.fromISO(range.endDate, { zone: "Africa/Cairo" }).endOf(
      "day",
    );
    if (!start.isValid || !end.isValid) continue;
    const conflict = await Appointment.exists({
      doctor: doctorId,
      status: "confirmed",
      startsAt: {
        $gte: start.toUTC().toJSDate(),
        $lte: end.toUTC().toJSDate(),
      },
    });
    if (conflict) {
      throw new AppError(409, "TIME_OFF_CONFLICT", ar.timeOffConflict);
    }
  }
}

async function assertSpecialty(
  value: unknown,
  fields: Record<string, string>,
): Promise<Types.ObjectId | undefined> {
  if (value === undefined) {
    fields.specialtyId = ar.invalidSpecialtyId;
    return undefined;
  }
  if (typeof value !== "string" || !isValidObjectId(value)) {
    fields.specialtyId = ar.invalidSpecialtyId;
    return undefined;
  }
  if (!(await Specialty.exists({ _id: value }))) {
    fields.specialtyId = ar.invalidSpecialty;
    return undefined;
  }
  return new Types.ObjectId(value);
}

async function requireDoctorDocument(
  id: string,
): Promise<HydratedDocument<IDoctor>> {
  if (!isValidObjectId(id)) {
    throw createNotFoundError(ar.doctorNotFound);
  }
  const doctor = await Doctor.findById(id);
  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }
  return doctor;
}

async function fetchAdminDoctor(id: string): Promise<AdminDoctorDto> {
  if (!isValidObjectId(id)) {
    throw createNotFoundError(ar.doctorNotFound);
  }
  const doctor = await Doctor.findById(id)
    .populate<{ specialty: PopulatedRef }>("specialty", "nameAr")
    .lean<DoctorLeanRecord | null>();
  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }
  return toAdminDoctorDto(doctor);
}

export async function listAdminDoctors(): Promise<{
  doctors: AdminDoctorDto[];
}> {
  const doctors = await Doctor.find()
    .populate<{ specialty: PopulatedRef }>("specialty", "nameAr")
    .sort({ isActive: -1, nameAr: 1 })
    .lean<DoctorLeanRecord[]>();

  return { doctors: doctors.map(toAdminDoctorDto) };
}

export async function createAdminDoctor(
  body: Record<string, unknown> | undefined,
): Promise<AdminDoctorDto> {
  const fields: Record<string, string> = {};

  const nameAr = readText(body?.nameAr, 3, 60);
  if (!nameAr) {
    fields.nameAr = ar.invalidName;
  }
  const titleAr = readText(body?.titleAr, 2, 60);
  if (!titleAr) {
    fields.titleAr = ar.invalidTitle;
  }
  const yearsOfExperience = readNumberInRange(
    body?.yearsOfExperience,
    0,
    60,
    true,
  );
  if (yearsOfExperience === undefined) {
    fields.yearsOfExperience = ar.invalidYearsOfExperience;
  }
  const consultationFee = readNumberInRange(
    body?.consultationFee,
    1,
    MAX_CONSULTATION_FEE,
    false,
  );
  if (consultationFee === undefined) {
    fields.consultationFee = ar.invalidConsultationFee;
  }
  const bioAr = readBio(body?.bioAr, fields);
  const servicesAr = readTextList(
    body?.servicesAr,
    fields,
    "servicesAr",
    ar.invalidServices,
  );
  const languagesAr = readTextList(
    body?.languagesAr,
    fields,
    "languagesAr",
    ar.invalidLanguages,
  );

  const specialtyId = await assertSpecialty(body?.specialtyId, fields);
  const weeklySchedule = parseWeeklySchedule(body?.weeklySchedule, fields);
  const timeOff = parseTimeOff(body?.timeOff, fields);
  const imageReference = readImageReference(body?.imageReference, fields);

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  const doctor = await Doctor.create({
    nameAr: nameAr ?? "",
    titleAr: titleAr ?? "",
    specialty: specialtyId,
    yearsOfExperience: yearsOfExperience ?? 0,
    consultationFee: consultationFee ?? 0,
    bioAr: bioAr ?? "",
    servicesAr: servicesAr ?? [],
    languagesAr: languagesAr ?? [],
    imageReference: imageReference ?? null,
    weeklySchedule,
    timeOff,
    isActive: true,
  });

  return fetchAdminDoctor(String(doctor._id));
}

export async function updateAdminDoctor(
  id: string,
  body: Record<string, unknown> | undefined,
): Promise<AdminDoctorDto> {
  const doctor = await requireDoctorDocument(id);
  const fields: Record<string, string> = {};

  if (body?.nameAr !== undefined) {
    const nameAr = readText(body.nameAr, 3, 60);
    if (!nameAr) {
      fields.nameAr = ar.invalidName;
    } else {
      doctor.nameAr = nameAr;
    }
  }
  if (body?.titleAr !== undefined) {
    const titleAr = readText(body.titleAr, 2, 60);
    if (!titleAr) {
      fields.titleAr = ar.invalidTitle;
    } else {
      doctor.titleAr = titleAr;
    }
  }
  if (body?.yearsOfExperience !== undefined) {
    const years = readNumberInRange(body.yearsOfExperience, 0, 60, true);
    if (years === undefined) {
      fields.yearsOfExperience = ar.invalidYearsOfExperience;
    } else {
      doctor.yearsOfExperience = years;
    }
  }
  if (body?.consultationFee !== undefined) {
    const fee = readNumberInRange(
      body.consultationFee,
      1,
      MAX_CONSULTATION_FEE,
      false,
    );
    if (fee === undefined) {
      fields.consultationFee = ar.invalidConsultationFee;
    } else {
      doctor.consultationFee = fee;
    }
  }
  if (body?.bioAr !== undefined) {
    const bioAr = readBio(body.bioAr, fields);
    if (bioAr !== undefined) {
      doctor.bioAr = bioAr;
    }
  }
  if (body?.servicesAr !== undefined) {
    const servicesAr = readTextList(
      body.servicesAr,
      fields,
      "servicesAr",
      ar.invalidServices,
    );
    if (servicesAr !== undefined) {
      doctor.servicesAr = servicesAr;
    }
  }
  if (body?.languagesAr !== undefined) {
    const languagesAr = readTextList(
      body.languagesAr,
      fields,
      "languagesAr",
      ar.invalidLanguages,
    );
    if (languagesAr !== undefined) {
      doctor.languagesAr = languagesAr;
    }
  }
  if (body?.specialtyId !== undefined) {
    if (
      typeof body.specialtyId !== "string" ||
      !isValidObjectId(body.specialtyId)
    ) {
      fields.specialtyId = ar.invalidSpecialtyId;
    } else if (!(await Specialty.exists({ _id: body.specialtyId }))) {
      fields.specialtyId = ar.invalidSpecialty;
    } else {
      doctor.specialty = new Types.ObjectId(body.specialtyId);
    }
  }
  if (body?.imageReference !== undefined) {
    const imageReference = readImageReference(body.imageReference, fields);
    if (imageReference !== undefined) {
      doctor.imageReference = imageReference;
    }
  }
  if (body?.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      fields.isActive = ar.invalidIsActive;
    } else {
      doctor.isActive = body.isActive;
    }
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  await doctor.save();
  return fetchAdminDoctor(id);
}

export async function replaceAdminDoctorSchedule(
  id: string,
  rawSchedule: unknown,
): Promise<AdminDoctorDto> {
  const doctor = await requireDoctorDocument(id);
  const fields: Record<string, string> = {};

  let weeklySchedule: IWeeklyScheduleEntry[] = [];
  if (!Array.isArray(rawSchedule)) {
    fields.weeklySchedule = ar.invalidSchedule;
  } else {
    weeklySchedule = parseWeeklySchedule(rawSchedule, fields);
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  doctor.weeklySchedule = weeklySchedule;
  await doctor.save();
  return fetchAdminDoctor(id);
}

export async function replaceAdminDoctorTimeOff(
  id: string,
  rawTimeOff: unknown,
): Promise<AdminDoctorDto> {
  const doctor = await requireDoctorDocument(id);
  const fields: Record<string, string> = {};
  const timeOff = parseTimeOff(rawTimeOff, fields);
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }
  await assertNoConfirmedAppointmentsInTimeOff(
    doctor._id as Types.ObjectId,
    timeOff,
  );
  doctor.timeOff = timeOff;
  await doctor.save();
  return fetchAdminDoctor(String(doctor._id));
}

export async function deleteAdminDoctor(id: string): Promise<AdminDoctorDto> {
  const doctor = await requireDoctorDocument(id);
  const now = new Date();

  const hasFutureAppointments = await Appointment.exists({
    doctor: doctor._id,
    status: "confirmed",
    startsAt: { $gte: now },
  });
  if (hasFutureAppointments) {
    throw new AppError(
      409,
      "HAS_FUTURE_APPOINTMENTS",
      ar.hasFutureAppointments,
    );
  }

  doctor.isActive = false;
  await doctor.save();
  return fetchAdminDoctor(id);
}

// Permanent removal is only safe for a doctor with no recorded history:
// appointments and visits keep referencing the doctor, so deleting the
// document would orphan that history. Such doctors must be deactivated
// (soft-deleted) instead. The linked login account, if any, is removed too.
export async function permanentlyDeleteAdminDoctor(
  id: string,
): Promise<{ id: string }> {
  const doctor = await requireDoctorDocument(id);

  const hasHistory =
    (await Appointment.exists({ doctor: doctor._id })) ||
    (await Visit.exists({ doctorId: doctor._id }));
  if (hasHistory) {
    throw new AppError(409, "HAS_DOCTOR_HISTORY", ar.hasDoctorHistory);
  }

  const linkedUserId = doctor.userId;
  await doctor.deleteOne();
  if (linkedUserId) {
    await User.deleteOne({ _id: linkedUserId, role: "doctor" });
  }
  return { id };
}
