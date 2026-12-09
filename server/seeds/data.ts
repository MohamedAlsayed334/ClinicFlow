import fs from "fs";
import path from "path";
import type { ScheduleKey } from "./schedules.js";

export interface SeedDoctorJson {
  nameAr: string;
  titleAr: string;
  specialtyName: string;
  areaName: string;
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
  weeklySchedule: ScheduleKey;
}

const DATA_DIR = path.join(__dirname, "data");

function readJson<T>(fileName: string): T {
  return JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, fileName), "utf8"),
  ) as T;
}

export function loadSeedSpecialties(): string[] {
  return readJson<string[]>("specialties.json");
}

export function loadSeedAreas(): string[] {
  return readJson<string[]>("areas.json");
}

export function loadSeedDoctors(): SeedDoctorJson[] {
  return readJson<SeedDoctorJson[]>("doctors.json");
}
