import { ar } from "../content/ar.js";
import { IWeeklyScheduleEntry } from "../models/Doctor.js";
import { createValidationError } from "./errors.js";
import { isValidObjectId } from "./validation.js";

const TIME_REGEX = /^([01]\d|2[0-3]):(00|30)$/;

export interface DoctorFieldsInput {
  nameAr: string;
  titleAr: string;
  specialty: string;
  area: string;
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
}

export interface CreateDoctorInput extends DoctorFieldsInput {
  weeklySchedule: IWeeklyScheduleEntry[];
}

export interface UpdateDoctorInput {
  nameAr?: string;
  titleAr?: string;
  specialty?: string;
  area?: string;
  yearsOfExperience?: number;
  rating?: number;
  reviewCount?: number;
  consultationFee?: number;
  clinicName?: string;
  clinicAddress?: string;
  isActive?: boolean;
  weeklySchedule?: IWeeklyScheduleEntry[];
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function readStringField(
  source: Record<string, unknown>,
  key: string,
  message: string,
  required: boolean,
  fields: Record<string, string>,
): string | undefined {
  const value = source[key];
  if (value === undefined) {
    if (required) {
      fields[key] = message;
    }
    return undefined;
  }
  if (typeof value !== "string" || value.trim().length === 0) {
    fields[key] = message;
    return undefined;
  }
  return value.trim();
}

function readNumberField(
  source: Record<string, unknown>,
  key: string,
  message: string,
  required: boolean,
  isValid: (value: number) => boolean,
  fields: Record<string, string>,
): number | undefined {
  const value = source[key];
  if (value === undefined) {
    if (required) {
      fields[key] = message;
    }
    return undefined;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || !isValid(value)) {
    fields[key] = message;
    return undefined;
  }
  return value;
}

function readObjectIdField(
  source: Record<string, unknown>,
  key: string,
  message: string,
  required: boolean,
  fields: Record<string, string>,
): string | undefined {
  const value = source[key];
  if (value === undefined) {
    if (required) {
      fields[key] = message;
    }
    return undefined;
  }
  if (typeof value !== "string" || !isValidObjectId(value.trim())) {
    fields[key] = message;
    return undefined;
  }
  return value.trim();
}

export function parseWeeklySchedule(
  value: unknown,
  required: boolean,
  fields: Record<string, string>,
): IWeeklyScheduleEntry[] | undefined {
  if (value === undefined) {
    if (required) {
      fields.weeklySchedule = ar.invalidWeeklySchedule;
    }
    return undefined;
  }
  if (!Array.isArray(value)) {
    fields.weeklySchedule = ar.invalidWeeklySchedule;
    return undefined;
  }

  const entries: IWeeklyScheduleEntry[] = [];
  const seenDays = new Set<number>();

  for (const rawEntry of value) {
    if (
      typeof rawEntry !== "object" ||
      rawEntry === null ||
      Array.isArray(rawEntry)
    ) {
      fields.weeklySchedule = ar.invalidWeeklySchedule;
      continue;
    }

    const entry = rawEntry as Record<string, unknown>;
    const dayOfWeek = entry.dayOfWeek;
    const startTime = entry.startTime;
    const endTime = entry.endTime;
    let isValidEntry = true;

    if (
      typeof dayOfWeek !== "number" ||
      !Number.isInteger(dayOfWeek) ||
      dayOfWeek < 0 ||
      dayOfWeek > 6
    ) {
      fields.dayOfWeek = ar.invalidDayOfWeek;
      isValidEntry = false;
    } else if (seenDays.has(dayOfWeek)) {
      fields.weeklySchedule = ar.duplicateScheduleDay;
      isValidEntry = false;
    } else {
      seenDays.add(dayOfWeek);
    }

    if (typeof startTime !== "string" || !TIME_REGEX.test(startTime)) {
      fields.startTime = ar.invalidStartTime;
      isValidEntry = false;
    }

    if (typeof endTime !== "string" || !TIME_REGEX.test(endTime)) {
      fields.endTime = ar.invalidEndTime;
      isValidEntry = false;
    }

    if (
      isValidEntry &&
      typeof startTime === "string" &&
      typeof endTime === "string" &&
      startTime >= endTime
    ) {
      fields.endTime = ar.invalidTimeRange;
      isValidEntry = false;
    }

    if (
      isValidEntry &&
      typeof dayOfWeek === "number" &&
      typeof startTime === "string" &&
      typeof endTime === "string"
    ) {
      entries.push({ dayOfWeek, startTime, endTime });
    }
  }

  entries.sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  return entries;
}

export function parseCreateDoctorBody(body: unknown): CreateDoctorInput {
  const source = asRecord(body);
  const fields: Record<string, string> = {};

  const nameAr = readStringField(
    source,
    "nameAr",
    ar.invalidDoctorName,
    true,
    fields,
  );
  const titleAr = readStringField(
    source,
    "titleAr",
    ar.invalidDoctorTitle,
    true,
    fields,
  );
  const specialty = readObjectIdField(
    source,
    "specialty",
    ar.invalidSpecialtyId,
    true,
    fields,
  );
  const area = readObjectIdField(
    source,
    "area",
    ar.invalidAreaId,
    true,
    fields,
  );
  const yearsOfExperience = readNumberField(
    source,
    "yearsOfExperience",
    ar.invalidYearsOfExperience,
    true,
    (value) => Number.isInteger(value) && value >= 0,
    fields,
  );
  const rating = readNumberField(
    source,
    "rating",
    ar.invalidRating,
    true,
    (value) => value >= 0 && value <= 5,
    fields,
  );
  const reviewCount = readNumberField(
    source,
    "reviewCount",
    ar.invalidReviewCount,
    true,
    (value) => Number.isInteger(value) && value >= 0,
    fields,
  );
  const consultationFee = readNumberField(
    source,
    "consultationFee",
    ar.invalidConsultationFee,
    true,
    (value) => value >= 0,
    fields,
  );
  const clinicName = readStringField(
    source,
    "clinicName",
    ar.invalidClinicName,
    true,
    fields,
  );
  const clinicAddress = readStringField(
    source,
    "clinicAddress",
    ar.invalidClinicAddress,
    true,
    fields,
  );
  const weeklySchedule =
    parseWeeklySchedule(source.weeklySchedule, false, fields) ?? [];

  if (
    nameAr === undefined ||
    titleAr === undefined ||
    specialty === undefined ||
    area === undefined ||
    yearsOfExperience === undefined ||
    rating === undefined ||
    reviewCount === undefined ||
    consultationFee === undefined ||
    clinicName === undefined ||
    clinicAddress === undefined ||
    Object.keys(fields).length > 0
  ) {
    throw createValidationError(fields);
  }

  return {
    nameAr,
    titleAr,
    specialty,
    area,
    yearsOfExperience,
    rating,
    reviewCount,
    consultationFee,
    clinicName,
    clinicAddress,
    weeklySchedule,
  };
}

export function parseUpdateDoctorBody(body: unknown): UpdateDoctorInput {
  const source = asRecord(body);
  const fields: Record<string, string> = {};
  const update: UpdateDoctorInput = {};

  const nameAr = readStringField(
    source,
    "nameAr",
    ar.invalidDoctorName,
    false,
    fields,
  );
  if (nameAr !== undefined) {
    update.nameAr = nameAr;
  }

  const titleAr = readStringField(
    source,
    "titleAr",
    ar.invalidDoctorTitle,
    false,
    fields,
  );
  if (titleAr !== undefined) {
    update.titleAr = titleAr;
  }

  const specialty = readObjectIdField(
    source,
    "specialty",
    ar.invalidSpecialtyId,
    false,
    fields,
  );
  if (specialty !== undefined) {
    update.specialty = specialty;
  }

  const area = readObjectIdField(
    source,
    "area",
    ar.invalidAreaId,
    false,
    fields,
  );
  if (area !== undefined) {
    update.area = area;
  }

  const yearsOfExperience = readNumberField(
    source,
    "yearsOfExperience",
    ar.invalidYearsOfExperience,
    false,
    (value) => Number.isInteger(value) && value >= 0,
    fields,
  );
  if (yearsOfExperience !== undefined) {
    update.yearsOfExperience = yearsOfExperience;
  }

  const rating = readNumberField(
    source,
    "rating",
    ar.invalidRating,
    false,
    (value) => value >= 0 && value <= 5,
    fields,
  );
  if (rating !== undefined) {
    update.rating = rating;
  }

  const reviewCount = readNumberField(
    source,
    "reviewCount",
    ar.invalidReviewCount,
    false,
    (value) => Number.isInteger(value) && value >= 0,
    fields,
  );
  if (reviewCount !== undefined) {
    update.reviewCount = reviewCount;
  }

  const consultationFee = readNumberField(
    source,
    "consultationFee",
    ar.invalidConsultationFee,
    false,
    (value) => value >= 0,
    fields,
  );
  if (consultationFee !== undefined) {
    update.consultationFee = consultationFee;
  }

  const clinicName = readStringField(
    source,
    "clinicName",
    ar.invalidClinicName,
    false,
    fields,
  );
  if (clinicName !== undefined) {
    update.clinicName = clinicName;
  }

  const clinicAddress = readStringField(
    source,
    "clinicAddress",
    ar.invalidClinicAddress,
    false,
    fields,
  );
  if (clinicAddress !== undefined) {
    update.clinicAddress = clinicAddress;
  }

  const isActive = source.isActive;
  if (isActive !== undefined) {
    if (typeof isActive !== "boolean") {
      fields.isActive = ar.invalidIsActive;
    } else {
      update.isActive = isActive;
    }
  }

  const weeklySchedule = parseWeeklySchedule(
    source.weeklySchedule,
    false,
    fields,
  );
  if (weeklySchedule !== undefined) {
    update.weeklySchedule = weeklySchedule;
  }

  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  if (Object.keys(update).length === 0) {
    throw createValidationError({ body: ar.noFieldsToUpdate });
  }

  return update;
}

export function parseScheduleBody(body: unknown): IWeeklyScheduleEntry[] {
  const source = asRecord(body);
  const fields: Record<string, string> = {};
  const weeklySchedule = parseWeeklySchedule(
    source.weeklySchedule,
    true,
    fields,
  );

  if (Object.keys(fields).length > 0 || weeklySchedule === undefined) {
    throw createValidationError(fields);
  }

  return weeklySchedule;
}
