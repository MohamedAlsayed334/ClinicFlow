import { Router } from "express";
import {
  addPrescriptionHandler,
  getMyRecordsHandler,
  getPatientHistoryHandler,
  listDoctorAppointmentsHandler,
  recordVisitHandler,
  updateVisitHandler,
} from "../controllers/clinicalController.js";
import { requireDoctor, requirePatient } from "../middleware/auth.js";

export function createClinicalRouter(): Router {
  const router = Router();
  router.get(
    "/doctor/appointments",
    requireDoctor,
    listDoctorAppointmentsHandler,
  );
  router.get(
    "/doctor/patients/:patientId/history",
    requireDoctor,
    getPatientHistoryHandler,
  );
  router.post(
    "/doctor/appointments/:code/visits",
    requireDoctor,
    recordVisitHandler,
  );
  router.patch("/doctor/visits/:visitId", requireDoctor, updateVisitHandler);
  router.post(
    "/doctor/visits/:visitId/prescriptions",
    requireDoctor,
    addPrescriptionHandler,
  );
  router.get("/me/records", requirePatient, getMyRecordsHandler);
  return router;
}
