import { Router } from "express";
import { getClinicInfoHandler } from "../controllers/clinicController.js";

export const clinicRouter = Router();

clinicRouter.get("/clinic", getClinicInfoHandler);
