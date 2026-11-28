import { Router } from "express";
import {
  getDoctorByIdHandler,
  getDoctorSlotsHandler,
  listDoctorsHandler,
} from "../controllers/doctorsController.js";
import { getDoctorImageHandler } from "../controllers/doctorImageController.js";

export const doctorsRouter = Router();

doctorsRouter.get("/doctors", listDoctorsHandler);
doctorsRouter.get("/doctors/:id/image", getDoctorImageHandler);
doctorsRouter.get("/doctors/:id/slots", getDoctorSlotsHandler);
doctorsRouter.get("/doctors/:id", getDoctorByIdHandler);
