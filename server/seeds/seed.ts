import bcrypt from "bcrypt";
import type mongoose from "mongoose";
import { env } from "../src/config/env.js";
import { connectDb } from "../src/config/db.js";
import { ar } from "../src/content/ar.js";
import { User } from "../src/models/User.js";
import { Specialty } from "../src/models/Specialty.js";
import { Area } from "../src/models/Area.js";
import { Doctor } from "../src/models/Doctor.js";
import { Appointment } from "../src/models/Appointment.js";
import { Payment } from "../src/models/Payment.js";
import { generateDoctorSlots } from "../src/services/slotGenerator.js";
import { generateBookingCode } from "../src/utils/bookingCode.js";
import { loadSeedAreas, loadSeedDoctors, loadSeedSpecialties } from "./data.js";
import { resolveSchedule } from "./schedules.js";

export interface SeedOptions {
  demo?: boolean;
}

export async function runSeed(options: SeedOptions = {}): Promise<void> {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment",
    );
  }
  if (!env.EMPLOYEE_EMAIL || !env.EMPLOYEE_PASSWORD) {
    throw new Error(
      "EMPLOYEE_EMAIL and EMPLOYEE_PASSWORD must be set in environment",
    );
  }

  await connectDb();

  await Payment.deleteMany({});
  await Appointment.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Area.deleteMany({});

  const normalizedAdminEmail = env.ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  await User.findOneAndUpdate(
    { email: normalizedAdminEmail },
    {
      name: "مدير النظام",
      email: normalizedAdminEmail,
      passwordHash,
      role: "admin",
      isActive: true,
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  const normalizedEmployeeEmail = env.EMPLOYEE_EMAIL.trim().toLowerCase();
  const employeePasswordHash = await bcrypt.hash(env.EMPLOYEE_PASSWORD, 10);
  await User.findOneAndUpdate(
    { email: normalizedEmployeeEmail },
    {
      name: ar.employeeSeedName,
      email: normalizedEmployeeEmail,
      passwordHash: employeePasswordHash,
      role: "employee",
      isActive: true,
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  const specialtyDocs = await Specialty.insertMany(
    loadSeedSpecialties().map((nameAr) => ({ nameAr })),
  );
  const specialtyMap = new Map(
    specialtyDocs.map((doc) => [doc.nameAr, doc._id]),
  );

  const areaDocs = await Area.insertMany(
    loadSeedAreas().map((nameAr) => ({ nameAr })),
  );
  const areaMap = new Map(areaDocs.map((doc) => [doc.nameAr, doc._id]));

  const doctorsData = loadSeedDoctors();
  const doctorsToInsert = doctorsData.map((doc) => {
    const specialtyId = specialtyMap.get(doc.specialtyName);
    const areaId = areaMap.get(doc.areaName);
    if (!specialtyId || !areaId) {
      throw new Error(`Missing specialty or area for ${doc.nameAr}`);
    }
    return {
      nameAr: doc.nameAr,
      titleAr: doc.titleAr,
      specialty: specialtyId,
      area: areaId,
      yearsOfExperience: doc.yearsOfExperience,
      rating: doc.rating,
      reviewCount: doc.reviewCount,
      consultationFee: doc.consultationFee,
      clinicName: doc.clinicName,
      clinicAddress: doc.clinicAddress,
      weeklySchedule: resolveSchedule(doc.weeklySchedule),
      isActive: true,
    };
  });

  const insertedDoctors = await Doctor.insertMany(doctorsToInsert);

  if (options.demo) {
    await seedDemoData(
      insertedDoctors.map((d) => ({
        id: d._id,
        weeklySchedule: d.weeklySchedule,
        consultationFee: d.consultationFee,
      })),
    );
  } else {
    await seedBaseSampleAppointments(insertedDoctors);
  }
}

type InsertedDoctor = {
  _id: mongoose.Types.ObjectId;
  weeklySchedule: { dayOfWeek: number; startTime: string; endTime: string }[];
  consultationFee: number;
};

async function seedBaseSampleAppointments(
  insertedDoctors: InsertedDoctor[],
): Promise<void> {
  const samplePatients = [
    { name: "أحمد محمد علي", phone: "01012345678" },
    { name: "سارة محمود حسن", phone: "01198765432" },
    { name: "خالد إبراهيم", phone: "01234567890" },
  ];

  const appointmentsToInsert = [];
  for (let i = 0; i < 3; i += 1) {
    const doctor = insertedDoctors[i];
    if (!doctor) continue;
    const daySlots = generateDoctorSlots(doctor.weeklySchedule, []);
    const firstSlot = daySlots[0]?.slots[0];
    if (!firstSlot) continue;
    const startsAt = new Date(firstSlot.startsAt);
    const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);
    const patient = samplePatients[i];
    appointmentsToInsert.push({
      code: generateBookingCode(),
      doctor: doctor._id,
      patientName: patient.name,
      patientPhone: patient.phone,
      startsAt,
      endsAt,
      status: "confirmed" as const,
      paymentMethod: "cash" as const,
      paymentStatus: "pending" as const,
    });
  }

  if (appointmentsToInsert.length > 0) {
    await Appointment.insertMany(appointmentsToInsert);
  }
}

async function seedDemoData(
  doctors: {
    id: mongoose.Types.ObjectId;
    weeklySchedule: { dayOfWeek: number; startTime: string; endTime: string }[];
    consultationFee: number;
  }[],
): Promise<void> {
  const now = new Date();
  const picks = doctors.slice(0, 4);
  let slotIndex = 0;
  for (const doc of picks) {
    const days = generateDoctorSlots(doc.weeklySchedule, [], now);
    const slot =
      days[0]?.slots[slotIndex] ?? days[0]?.slots[0] ?? days[1]?.slots[0];
    if (!slot) continue;
    const startsAt = new Date(slot.startsAt);
    const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);
    const appt = await Appointment.create({
      code: generateBookingCode(),
      doctor: doc.id,
      patientName: `مريض تجريبي ${slotIndex + 1}`,
      patientPhone: `010100000${slotIndex}${slotIndex}`,
      startsAt,
      endsAt,
      status: "confirmed",
      paymentMethod: slotIndex % 2 === 0 ? "cash" : "online",
      paymentStatus: "pending",
    });
    if (slotIndex % 2 === 0) {
      await Payment.create({
        appointmentId: appt._id,
        method: "cash",
        status: "paid",
        amount: doc.consultationFee,
        currency: "EGP",
        paidAt: now,
      });
      appt.paymentStatus = "paid";
      await appt.save();
    } else {
      await Payment.create({
        appointmentId: appt._id,
        method: "online",
        status: "pending",
        amount: doc.consultationFee,
        currency: "EGP",
      });
    }
    slotIndex += 1;
  }

  const doc = picks[0];
  if (doc) {
    const days = generateDoctorSlots(doc.weeklySchedule, [], now);
    const slot = days[1]?.slots[1] ?? days[0]?.slots[2];
    if (slot) {
      const startsAt = new Date(slot.startsAt);
      await Appointment.create({
        code: generateBookingCode(),
        doctor: doc.id,
        patientName: "مريض ملغي تجريبي",
        patientPhone: "01019999999",
        startsAt,
        endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
        status: "cancelled",
        paymentMethod: "cash",
        paymentStatus: "pending",
        cancelledAt: now,
        cancelledBy: "admin",
      });
    }
  }
}
