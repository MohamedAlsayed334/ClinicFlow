import fs from "fs";
import path from "path";
import { DateTime } from "luxon";
import type { IWeeklyScheduleEntry } from "./models/Doctor.js";

export type ScheduleKey =
  | "STANDARD_SCHEDULE"
  | "SHORT_WITH_SATURDAY_SCHEDULE"
  | "EVENING_SCHEDULE"
  | "WITHOUT_TODAY";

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

const STANDARD_SCHEDULE: IWeeklyScheduleEntry[] = [
  { dayOfWeek: 0, startTime: "10:00", endTime: "18:00" },
  { dayOfWeek: 1, startTime: "10:00", endTime: "18:00" },
  { dayOfWeek: 2, startTime: "10:00", endTime: "18:00" },
  { dayOfWeek: 3, startTime: "10:00", endTime: "18:00" },
  { dayOfWeek: 4, startTime: "10:00", endTime: "18:00" },
];

const SHORT_WITH_SATURDAY_SCHEDULE: IWeeklyScheduleEntry[] = [
  { dayOfWeek: 0, startTime: "12:00", endTime: "16:00" },
  { dayOfWeek: 2, startTime: "12:00", endTime: "16:00" },
  { dayOfWeek: 6, startTime: "11:00", endTime: "15:00" },
];

const EVENING_SCHEDULE: IWeeklyScheduleEntry[] = [
  { dayOfWeek: 0, startTime: "16:00", endTime: "21:00" },
  { dayOfWeek: 1, startTime: "16:00", endTime: "21:00" },
  { dayOfWeek: 3, startTime: "16:00", endTime: "21:00" },
  { dayOfWeek: 4, startTime: "16:00", endTime: "21:00" },
  { dayOfWeek: 6, startTime: "14:00", endTime: "19:00" },
];

function buildScheduleExcludingToday(
  now: Date = new Date(),
): IWeeklyScheduleEntry[] {
  const todayWeekday =
    DateTime.fromJSDate(now).setZone("Africa/Cairo").weekday % 7;
  return [0, 1, 2, 3, 4, 6]
    .filter((day) => day !== todayWeekday)
    .map((dayOfWeek) => ({
      dayOfWeek,
      startTime: "10:00",
      endTime: "16:00",
    }));
}

export function resolveSchedule(
  key: ScheduleKey,
  now: Date = new Date(),
): IWeeklyScheduleEntry[] {
  switch (key) {
    case "STANDARD_SCHEDULE":
      return STANDARD_SCHEDULE;
    case "SHORT_WITH_SATURDAY_SCHEDULE":
      return SHORT_WITH_SATURDAY_SCHEDULE;
    case "EVENING_SCHEDULE":
      return EVENING_SCHEDULE;
    case "WITHOUT_TODAY":
      return buildScheduleExcludingToday(now);
    default: {
      const _exhaustive: never = key;
      throw new Error(`Unknown schedule key: ${String(_exhaustive)}`);
    }
  }
}

function resolveDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "../scripts/data"),
    path.resolve(process.cwd(), "scripts/data"),
    path.resolve(__dirname, "../../scripts/data"),
    path.resolve(__dirname, "../../../scripts/data"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "doctors.json"))) return candidate;
  }
  throw new Error(
    `Seed data directory not found. Looked in: ${candidates.join(", ")}`,
  );
}

function readJson<T>(fileName: string): T {
  const full = path.join(resolveDataDir(), fileName);
  return JSON.parse(fs.readFileSync(full, "utf8")) as T;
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
