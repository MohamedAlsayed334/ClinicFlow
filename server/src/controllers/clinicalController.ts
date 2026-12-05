import { NextFunction, Request, Response } from "express";
import { ar } from "../content/ar.js";
import { AppError } from "../utils/errors.js";
import { stringField } from "../utils/request.js";
import {
  addPrescription,
  getMyRecords,
  getPatientHistory,
  listDoctorAppointments,
  recordVisit,
  updateVisit,
} from "../services/clinicalService.js";

function currentUserId(req: Request): string {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", ar.unauthenticated);
  }
  return req.authUser.sub;
}

export async function listDoctorAppointmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.json(await listDoctorAppointments(currentUserId(req)));
  } catch (err) {
    next(err);
  }
}

export async function getPatientHistoryHandler(
  req: Request<{ patientId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.json(await getPatientHistory(currentUserId(req), req.params.patientId));
  } catch (err) {
    next(err);
  }
}

export async function recordVisitHandler(
  req: Request<{ code: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const visit = await recordVisit(currentUserId(req), req.params.code, {
      symptomsAr: stringField(body?.symptomsAr),
      diagnosisAr: stringField(body?.diagnosisAr),
      notesAr: stringField(body?.notesAr),
    });
    res.status(201).json({ visit });
  } catch (err) {
    next(err);
  }
}

export async function updateVisitHandler(
  req: Request<{ visitId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const visit = await updateVisit(currentUserId(req), req.params.visitId, {
      symptomsAr:
        body?.symptomsAr === undefined
          ? undefined
          : stringField(body.symptomsAr),
      diagnosisAr:
        body?.diagnosisAr === undefined
          ? undefined
          : stringField(body.diagnosisAr),
      notesAr:
        body?.notesAr === undefined ? undefined : stringField(body.notesAr),
    });
    res.json({ visit });
  } catch (err) {
    next(err);
  }
}

export async function addPrescriptionHandler(
  req: Request<{ visitId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown> | undefined;
    const rawDuration = body?.durationDays;
    const durationDays =
      typeof rawDuration === "number"
        ? rawDuration
        : Number(stringField(rawDuration));
    const prescription = await addPrescription(
      currentUserId(req),
      req.params.visitId,
      {
        medicationAr: stringField(body?.medicationAr),
        doseAr: stringField(body?.doseAr),
        frequencyAr: stringField(body?.frequencyAr),
        durationDays,
        notesAr: stringField(body?.notesAr) || undefined,
      },
    );
    res.status(201).json({ prescription });
  } catch (err) {
    next(err);
  }
}

export async function getMyRecordsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    res.json(await getMyRecords(currentUserId(req)));
  } catch (err) {
    next(err);
  }
}
