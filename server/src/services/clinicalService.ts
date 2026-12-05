import { Types } from "mongoose";
import { ar } from "../content/ar.js";
import { Appointment, IAppointment } from "../models/Appointment.js";
import { Doctor, IDoctor } from "../models/Doctor.js";
import { IPrescription, Prescription } from "../models/Prescription.js";
import { IVisit, Visit } from "../models/Visit.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
} from "../utils/errors.js";
import {
  isValidObjectId,
  isValidPhone,
  normalizePhone,
} from "../utils/validation.js";
import { expireOverdueOnlineAppointments } from "./paymentsService.js";
import {
  QUEUE_DOCTOR_FIELDS,
  QueueAppointmentDto,
  QueueAppointmentRecord,
  QueueDoctorSummary,
  splitAppointmentQueue,
  toQueueDoctorDto,
} from "./appointmentQueue.js";

const VISIT_TEXT_MIN = 2;
const VISIT_TEXT_MAX = 2000;
const VISIT_NOTES_MAX = 5000;
const PRESCRIPTION_TEXT_MAX = 200;
const PRESCRIPTION_NOTES_MAX = 1000;
const MAX_DURATION_DAYS = 365;

export interface VisitInput {
  symptomsAr?: string;
  diagnosisAr?: string;
  notesAr?: string;
}

export interface PrescriptionInput {
  medicationAr: string;
  doseAr: string;
  frequencyAr: string;
  durationDays: number;
  notesAr?: string;
}

export interface VisitDto {
  id: string;
  appointmentId: string;
  patientId: string | null;
  doctorId: string;
  authorId: string;
  symptomsAr: string;
  diagnosisAr: string;
  notesAr: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionDto {
  id: string;
  visitId: string;
  medicationAr: string;
  doseAr: string;
  frequencyAr: string;
  durationDays: number;
  notesAr: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PatientHistoryDto {
  patient: {
    id: string | null;
    name: string;
    phone: string;
  };
  appointments: QueueAppointmentDto[];
  visits: VisitDto[];
  prescriptions: PrescriptionDto[];
}

export interface PatientRecordDto {
  appointment: {
    id: string;
    code: string;
    startsAt: string;
    endsAt: string;
    doctor: {
      id: string;
      nameAr: string;
      titleAr: string;
      clinicName: string;
    };
  };
  visit: VisitDto;
  prescriptions: PrescriptionDto[];
}

interface RecordDoctorSummary {
  _id: Types.ObjectId;
  nameAr: string;
  titleAr: string;
  clinicName: string;
}

function isFilledText(value: string, min: number, max: number): boolean {
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max;
}

function toVisitDto(visit: IVisit): VisitDto {
  return {
    id: String(visit._id),
    appointmentId: String(visit.appointmentId),
    patientId: visit.patientId ? String(visit.patientId) : null,
    doctorId: String(visit.doctorId),
    authorId: String(visit.authorId),
    symptomsAr: visit.symptomsAr,
    diagnosisAr: visit.diagnosisAr,
    notesAr: visit.notesAr ?? "",
    createdAt: visit.createdAt.toISOString(),
    updatedAt: visit.updatedAt.toISOString(),
  };
}

function toPrescriptionDto(prescription: IPrescription): PrescriptionDto {
  return {
    id: String(prescription._id),
    visitId: String(prescription.visitId),
    medicationAr: prescription.medicationAr,
    doseAr: prescription.doseAr,
    frequencyAr: prescription.frequencyAr,
    durationDays: prescription.durationDays,
    notesAr: prescription.notesAr ?? null,
    createdAt: prescription.createdAt.toISOString(),
    updatedAt: prescription.updatedAt.toISOString(),
  };
}

function validateVisitInput(input: VisitInput, requireAll: boolean): void {
  const fields: Record<string, string> = {};
  if (requireAll || input.symptomsAr !== undefined) {
    if (!isFilledText(input.symptomsAr ?? "", VISIT_TEXT_MIN, VISIT_TEXT_MAX)) {
      fields.symptomsAr = ar.invalidSymptoms;
    }
  }
  if (requireAll || input.diagnosisAr !== undefined) {
    if (
      !isFilledText(input.diagnosisAr ?? "", VISIT_TEXT_MIN, VISIT_TEXT_MAX)
    ) {
      fields.diagnosisAr = ar.invalidDiagnosis;
    }
  }
  if (
    input.notesAr !== undefined &&
    input.notesAr.trim().length > VISIT_NOTES_MAX
  ) {
    fields.notesAr = ar.invalidClinicalNotes;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }
}

function validatePrescriptionInput(input: PrescriptionInput): void {
  const fields: Record<string, string> = {};
  if (!isFilledText(input.medicationAr, 1, PRESCRIPTION_TEXT_MAX)) {
    fields.medicationAr = ar.invalidMedication;
  }
  if (!isFilledText(input.doseAr, 1, PRESCRIPTION_TEXT_MAX)) {
    fields.doseAr = ar.invalidDose;
  }
  if (!isFilledText(input.frequencyAr, 1, PRESCRIPTION_TEXT_MAX)) {
    fields.frequencyAr = ar.invalidFrequency;
  }
  if (
    !Number.isInteger(input.durationDays) ||
    input.durationDays < 1 ||
    input.durationDays > MAX_DURATION_DAYS
  ) {
    fields.durationDays = ar.invalidDuration;
  }
  if (
    input.notesAr !== undefined &&
    input.notesAr.trim().length > PRESCRIPTION_NOTES_MAX
  ) {
    fields.notesAr = ar.invalidClinicalNotes;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }
}

async function requireDoctorProfile(userId: string): Promise<IDoctor> {
  if (!isValidObjectId(userId)) {
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }
  const doctor = await Doctor.findOne({ userId: new Types.ObjectId(userId) });
  if (!doctor) {
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }
  return doctor;
}

function toDoctorSummary(
  doctor: IDoctor,
  doctorId: Types.ObjectId,
): QueueDoctorSummary {
  return {
    _id: doctorId,
    nameAr: doctor.nameAr,
    clinicName: doctor.clinicName,
    clinicAddress: doctor.clinicAddress,
    consultationFee: doctor.consultationFee,
  };
}

function toHistoryAppointmentDto(
  appointment: IAppointment,
  doctor: QueueDoctorSummary,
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
    doctor: toQueueDoctorDto(doctor),
  };
}

async function findOwnedVisit(
  userId: string,
  visitId: string,
): Promise<IVisit> {
  if (!isValidObjectId(visitId)) {
    throw createNotFoundError(ar.visitNotFound);
  }
  const visit = await Visit.findById(visitId);
  if (!visit) {
    throw createNotFoundError(ar.visitNotFound);
  }
  if (String(visit.authorId) !== userId) {
    throw new AppError(403, "FORBIDDEN", ar.visitNotOwned);
  }
  return visit;
}

export async function listDoctorAppointments(userId: string): Promise<{
  today: QueueAppointmentDto[];
  upcoming: QueueAppointmentDto[];
}> {
  const doctor = await requireDoctorProfile(userId);
  const doctorId = new Types.ObjectId(String(doctor._id));
  const now = new Date();
  await expireOverdueOnlineAppointments(now);
  const appointments = await Appointment.find({
    doctor: doctorId,
    status: "confirmed",
  })
    .populate<{ doctor: QueueDoctorSummary }>("doctor", QUEUE_DOCTOR_FIELDS)
    .sort({ startsAt: 1 });

  return splitAppointmentQueue(
    appointments as unknown as QueueAppointmentRecord[],
    now,
  );
}

export async function getPatientHistory(
  userId: string,
  patientKey: string,
): Promise<PatientHistoryDto> {
  const doctor = await requireDoctorProfile(userId);
  const doctorId = new Types.ObjectId(String(doctor._id));

  let patientFilter: Record<string, unknown> | null = null;
  if (isValidObjectId(patientKey)) {
    patientFilter = { user: new Types.ObjectId(patientKey) };
  } else if (isValidPhone(patientKey)) {
    patientFilter = { patientPhone: normalizePhone(patientKey) };
  }
  if (!patientFilter) {
    throw createNotFoundError(ar.patientNotFound);
  }

  const appointments = await Appointment.find({
    doctor: doctorId,
    ...patientFilter,
  }).sort({ startsAt: -1 });

  if (appointments.length === 0) {
    throw createNotFoundError(ar.patientNotFound);
  }

  const appointmentIds = appointments.map((appointment) => appointment._id);
  const visits = await Visit.find({
    appointmentId: { $in: appointmentIds },
    doctorId,
  }).sort({ createdAt: -1 });
  const prescriptions = await Prescription.find({
    visitId: { $in: visits.map((visit) => visit._id) },
  }).sort({ createdAt: 1 });

  const doctorSummary = toDoctorSummary(doctor, doctorId);
  const latest = appointments[0];

  return {
    patient: {
      id: latest.user ? String(latest.user) : null,
      name: latest.patientName,
      phone: latest.patientPhone,
    },
    appointments: appointments.map((appointment) =>
      toHistoryAppointmentDto(appointment, doctorSummary),
    ),
    visits: visits.map(toVisitDto),
    prescriptions: prescriptions.map(toPrescriptionDto),
  };
}

export async function recordVisit(
  userId: string,
  code: string,
  input: VisitInput,
): Promise<VisitDto> {
  const doctor = await requireDoctorProfile(userId);
  const doctorId = new Types.ObjectId(String(doctor._id));
  const appointment = await Appointment.findOne({
    code: code.trim().toUpperCase(),
  });
  if (!appointment) {
    throw createNotFoundError(ar.appointmentNotFound);
  }
  if (String(appointment.doctor) !== String(doctorId)) {
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }
  if (appointment.status !== "confirmed") {
    throw new AppError(422, "APPOINTMENT_CANCELLED", ar.appointmentCancelled);
  }
  if (!appointment.checkedInAt) {
    throw new AppError(422, "NOT_CHECKED_IN", ar.notCheckedIn);
  }

  validateVisitInput(input, true);

  const authorId = new Types.ObjectId(userId);
  const visit = await Visit.create({
    appointmentId: appointment._id,
    patientId: appointment.user,
    doctorId,
    authorId,
    symptomsAr: (input.symptomsAr ?? "").trim(),
    diagnosisAr: (input.diagnosisAr ?? "").trim(),
    notesAr: (input.notesAr ?? "").trim(),
    createdBy: authorId,
    updatedBy: authorId,
  });

  return toVisitDto(visit);
}

export async function updateVisit(
  userId: string,
  visitId: string,
  input: VisitInput,
): Promise<VisitDto> {
  await requireDoctorProfile(userId);
  const visit = await findOwnedVisit(userId, visitId);
  validateVisitInput(input, false);

  if (input.symptomsAr !== undefined) {
    visit.symptomsAr = input.symptomsAr.trim();
  }
  if (input.diagnosisAr !== undefined) {
    visit.diagnosisAr = input.diagnosisAr.trim();
  }
  if (input.notesAr !== undefined) {
    visit.notesAr = input.notesAr.trim();
  }
  visit.updatedBy = new Types.ObjectId(userId);
  await visit.save();

  return toVisitDto(visit);
}

export async function addPrescription(
  userId: string,
  visitId: string,
  input: PrescriptionInput,
): Promise<PrescriptionDto> {
  await requireDoctorProfile(userId);
  const visit = await findOwnedVisit(userId, visitId);
  validatePrescriptionInput(input);

  const authorId = new Types.ObjectId(userId);
  const prescription = await Prescription.create({
    visitId: visit._id,
    medicationAr: input.medicationAr.trim(),
    doseAr: input.doseAr.trim(),
    frequencyAr: input.frequencyAr.trim(),
    durationDays: input.durationDays,
    notesAr: input.notesAr?.trim() || undefined,
    createdBy: authorId,
    updatedBy: authorId,
  });

  return toPrescriptionDto(prescription);
}

export async function getMyRecords(
  userId: string,
): Promise<{ records: PatientRecordDto[] }> {
  if (!isValidObjectId(userId)) {
    throw new AppError(403, "FORBIDDEN", ar.forbidden);
  }
  const patientId = new Types.ObjectId(userId);
  const visits = await Visit.find({ patientId }).sort({ createdAt: -1 });
  const appointments = await Appointment.find({
    _id: { $in: visits.map((visit) => visit.appointmentId) },
  }).populate<{ doctor: RecordDoctorSummary }>(
    "doctor",
    "nameAr titleAr clinicName",
  );
  const prescriptions = await Prescription.find({
    visitId: { $in: visits.map((visit) => visit._id) },
  }).sort({ createdAt: 1 });

  const appointmentById = new Map(
    appointments.map((appointment) => [String(appointment._id), appointment]),
  );
  const prescriptionsByVisit = new Map<string, PrescriptionDto[]>();
  for (const prescription of prescriptions) {
    const key = String(prescription.visitId);
    const list = prescriptionsByVisit.get(key) ?? [];
    list.push(toPrescriptionDto(prescription));
    prescriptionsByVisit.set(key, list);
  }

  const records: PatientRecordDto[] = [];
  for (const visit of visits) {
    const appointment = appointmentById.get(String(visit.appointmentId));
    if (!appointment) {
      continue;
    }
    records.push({
      appointment: {
        id: String(appointment._id),
        code: appointment.code,
        startsAt: appointment.startsAt.toISOString(),
        endsAt: appointment.endsAt.toISOString(),
        doctor: {
          id: String(appointment.doctor._id),
          nameAr: appointment.doctor.nameAr,
          titleAr: appointment.doctor.titleAr,
          clinicName: appointment.doctor.clinicName,
        },
      },
      visit: toVisitDto(visit),
      prescriptions: prescriptionsByVisit.get(String(visit._id)) ?? [],
    });
  }

  records.sort((a, b) =>
    b.appointment.startsAt.localeCompare(a.appointment.startsAt),
  );
  return { records };
}
