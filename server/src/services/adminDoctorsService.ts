import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import { Appointment } from "../models/Appointment.js";
import { Area } from "../models/Area.js";
import { Doctor, IWeeklyScheduleEntry } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import {
  createConflictError,
  createNotFoundError,
  createValidationError,
} from "../utils/errors.js";
import { CreateDoctorInput, UpdateDoctorInput } from "../utils/doctorInput.js";

export interface AdminDoctorDto {
  id: string;
  nameAr: string;
  titleAr: string;
  specialty: { id: string; nameAr: string };
  area: { id: string; nameAr: string };
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
  weeklySchedule: IWeeklyScheduleEntry[];
  isActive: boolean;
}

export interface AdminDoctorListParams {
  page: number;
  pageSize: number;
}

export interface AdminDoctorListResponse {
  items: AdminDoctorDto[];
  total: number;
  page: number;
  pageSize: number;
}

interface PopulatedRef {
  _id: Types.ObjectId;
  nameAr: string;
}

interface AdminDoctorLean {
  _id: Types.ObjectId;
  nameAr: string;
  titleAr: string;
  specialty: PopulatedRef | null;
  area: PopulatedRef | null;
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
  weeklySchedule: IWeeklyScheduleEntry[];
  isActive: boolean;
}

function mapDoctorToDto(doc: AdminDoctorLean): AdminDoctorDto {
  return {
    id: String(doc._id),
    nameAr: doc.nameAr,
    titleAr: doc.titleAr,
    specialty: doc.specialty
      ? { id: String(doc.specialty._id), nameAr: doc.specialty.nameAr }
      : { id: "", nameAr: "" },
    area: doc.area
      ? { id: String(doc.area._id), nameAr: doc.area.nameAr }
      : { id: "", nameAr: "" },
    yearsOfExperience: doc.yearsOfExperience,
    rating: doc.rating,
    reviewCount: doc.reviewCount,
    consultationFee: doc.consultationFee,
    clinicName: doc.clinicName,
    clinicAddress: doc.clinicAddress,
    weeklySchedule: doc.weeklySchedule.map((entry) => ({
      dayOfWeek: entry.dayOfWeek,
      startTime: entry.startTime,
      endTime: entry.endTime,
    })),
    isActive: doc.isActive,
  };
}

async function loadAdminDoctor(id: string): Promise<AdminDoctorDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const doctor = await Doctor.findById(id)
    .populate<{ specialty: PopulatedRef | null }>("specialty", "nameAr")
    .populate<{ area: PopulatedRef | null }>("area", "nameAr")
    .lean<AdminDoctorLean | null>();

  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  return mapDoctorToDto(doctor);
}

async function assertNoFutureAppointments(
  doctorId: Types.ObjectId,
  now: Date,
): Promise<void> {
  const futureAppointments = await Appointment.countDocuments({
    doctor: doctorId,
    status: "confirmed",
    startsAt: { $gte: now },
  });

  if (futureAppointments > 0) {
    throw createConflictError(
      "HAS_FUTURE_APPOINTMENTS",
      ar.hasFutureAppointments,
    );
  }
}

async function assertReferencesExist(
  specialtyId?: string,
  areaId?: string,
): Promise<void> {
  const [specialtyExists, areaExists] = await Promise.all([
    specialtyId
      ? Specialty.exists({ _id: specialtyId })
      : Promise.resolve(null),
    areaId ? Area.exists({ _id: areaId }) : Promise.resolve(null),
  ]);

  const fields: Record<string, string> = {};
  if (specialtyId && !specialtyExists) {
    fields.specialty = ar.invalidSpecialtyId;
  }
  if (areaId && !areaExists) {
    fields.area = ar.invalidAreaId;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }
}

function roundRating(rating: number): number {
  return Math.round(rating * 10) / 10;
}

export async function listAdminDoctors(
  params: AdminDoctorListParams,
): Promise<AdminDoctorListResponse> {
  const [doctors, total] = await Promise.all([
    Doctor.find()
      .populate<{ specialty: PopulatedRef | null }>("specialty", "nameAr")
      .populate<{ area: PopulatedRef | null }>("area", "nameAr")
      .sort({ createdAt: -1 })
      .skip((params.page - 1) * params.pageSize)
      .limit(params.pageSize)
      .lean<AdminDoctorLean[]>(),
    Doctor.countDocuments(),
  ]);

  return {
    items: doctors.map(mapDoctorToDto),
    total,
    page: params.page,
    pageSize: params.pageSize,
  };
}

export async function createAdminDoctor(
  input: CreateDoctorInput,
): Promise<AdminDoctorDto> {
  await assertReferencesExist(input.specialty, input.area);

  const created = await Doctor.create({
    ...input,
    rating: roundRating(input.rating),
    isActive: true,
  });

  return loadAdminDoctor(String(created._id));
}

export async function updateAdminDoctor(
  id: string,
  input: UpdateDoctorInput,
): Promise<AdminDoctorDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const existing = await Doctor.findById(id).select("_id").lean();
  if (!existing) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  await assertReferencesExist(input.specialty, input.area);

  if (input.isActive === false) {
    await assertNoFutureAppointments(existing._id, new Date());
  }

  const update: Record<string, unknown> = { ...input };
  if (input.rating !== undefined) {
    update.rating = roundRating(input.rating);
  }

  await Doctor.findByIdAndUpdate(id, { $set: update }, { runValidators: true });

  return loadAdminDoctor(id);
}

export async function replaceAdminDoctorSchedule(
  id: string,
  weeklySchedule: IWeeklyScheduleEntry[],
): Promise<AdminDoctorDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const updated = await Doctor.findByIdAndUpdate(
    id,
    { $set: { weeklySchedule } },
    { runValidators: true, returnDocument: "after" },
  ).lean();

  if (!updated) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  return loadAdminDoctor(id);
}

export async function softDeleteAdminDoctor(
  id: string,
  now: Date = new Date(),
): Promise<AdminDoctorDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const doctor = await Doctor.findById(id).select("_id").lean();
  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  await assertNoFutureAppointments(doctor._id, now);

  await Doctor.findByIdAndUpdate(id, { $set: { isActive: false } });

  return loadAdminDoctor(id);
}
