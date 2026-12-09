import bcrypt from "bcrypt";
import type mongoose from "mongoose";
import { DateTime } from "luxon";
import { env } from "../src/config/env.js";
import { connectDb } from "../src/config/db.js";
import { ar } from "../src/content/ar.js";
import { User } from "../src/models/User.js";
import { Specialty } from "../src/models/Specialty.js";
import { Area } from "../src/models/Area.js";
import { Doctor } from "../src/models/Doctor.js";
import { Appointment } from "../src/models/Appointment.js";
import { Payment } from "../src/models/Payment.js";
import { Visit } from "../src/models/Visit.js";
import { Prescription } from "../src/models/Prescription.js";
import { StripeWebhookEvent } from "../src/models/StripeWebhookEvent.js";
import { generateBookingCode } from "../src/utils/bookingCode.js";
import { loadSeedAreas, loadSeedDoctors, loadSeedSpecialties } from "./data.js";
import { resolveSchedule } from "./schedules.js";
import type {
  AppointmentStatus,
  CancelledBy,
  IAppointment,
  PaymentMethod,
  PaymentStatus,
} from "../src/models/Appointment.js";
import type { IUser } from "../src/models/User.js";

const CAIRO_ZONE = "Africa/Cairo";
export const SEED_DOCTOR_EMAIL = "doctor@clinic.test";
const PATIENT_ACCOUNT_PASSWORD = "PatientPass123";
const DOCTOR_ACCOUNT_PASSWORD = "DoctorPass123";

type PatientKey = "patient1" | "patient2";

interface AppointmentSpec {
  dayOffset: number;
  hour: number;
  minute?: number;
  doctorIndex: number;
  patient?: PatientKey;
  guestName?: string;
  guestPhone?: string;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  checkedIn?: boolean;
  cancelledBy?: CancelledBy;
  paidToday?: boolean;
}

interface PrescriptionSpec {
  medicationAr: string;
  doseAr: string;
  frequencyAr: string;
  durationDays: number;
  notesAr?: string;
}

const GUEST_PATIENTS = [
  { name: "منى عبد الرحمن", phone: "01023456789" },
  { name: "حسن علي محمود", phone: "01134567890" },
  { name: "نورهان سامي", phone: "01245678901" },
  { name: "طارق فؤاد", phone: "01056789012" },
  { name: "ياسمين خالد", phone: "01167890123" },
  { name: "عمر شريف", phone: "01278901234" },
];

const APPOINTMENT_SPECS: AppointmentSpec[] = [
  {
    dayOffset: -7,
    hour: 10,
    doctorIndex: 0,
    patient: "patient1",
    status: "confirmed",
    paymentMethod: "cash",
    paymentStatus: "paid",
    checkedIn: true,
  },
  {
    dayOffset: -5,
    hour: 11,
    doctorIndex: 0,
    patient: "patient2",
    status: "confirmed",
    paymentMethod: "online",
    paymentStatus: "paid",
    checkedIn: true,
  },
  {
    dayOffset: -4,
    hour: 11,
    doctorIndex: 1,
    guestName: GUEST_PATIENTS[0].name,
    guestPhone: GUEST_PATIENTS[0].phone,
    status: "no_show",
    paymentMethod: "cash",
    paymentStatus: "pending",
  },
  {
    dayOffset: -3,
    hour: 12,
    doctorIndex: 2,
    guestName: GUEST_PATIENTS[1].name,
    guestPhone: GUEST_PATIENTS[1].phone,
    status: "cancelled",
    paymentMethod: "online",
    paymentStatus: "refunded",
    cancelledBy: "patient",
  },
  {
    dayOffset: 0,
    hour: 8,
    doctorIndex: 0,
    guestName: GUEST_PATIENTS[2].name,
    guestPhone: GUEST_PATIENTS[2].phone,
    status: "cancelled",
    paymentMethod: "online",
    paymentStatus: "refund_pending",
    cancelledBy: "admin",
  },
  {
    dayOffset: -1,
    hour: 13,
    doctorIndex: 1,
    guestName: GUEST_PATIENTS[3].name,
    guestPhone: GUEST_PATIENTS[3].phone,
    status: "cancelled",
    paymentMethod: "online",
    paymentStatus: "failed",
    cancelledBy: "employee",
  },
  {
    dayOffset: 0,
    hour: 9,
    doctorIndex: 0,
    patient: "patient1",
    status: "confirmed",
    paymentMethod: "cash",
    paymentStatus: "paid",
    paidToday: true,
  },
  {
    dayOffset: 0,
    hour: 10,
    doctorIndex: 2,
    patient: "patient2",
    status: "confirmed",
    paymentMethod: "online",
    paymentStatus: "paid",
    paidToday: true,
  },
  {
    dayOffset: 1,
    hour: 10,
    doctorIndex: 0,
    guestName: GUEST_PATIENTS[4].name,
    guestPhone: GUEST_PATIENTS[4].phone,
    status: "confirmed",
    paymentMethod: "cash",
    paymentStatus: "pending",
  },
  {
    dayOffset: 2,
    hour: 11,
    doctorIndex: 1,
    guestName: GUEST_PATIENTS[5].name,
    guestPhone: GUEST_PATIENTS[5].phone,
    status: "confirmed",
    paymentMethod: "online",
    paymentStatus: "paid",
  },
];

export async function runSeed(): Promise<void> {
  assertSeedEnvironment();
  await connectDb();

  await Prescription.deleteMany({});
  await Visit.deleteMany({});
  await Payment.deleteMany({});
  await Appointment.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Area.deleteMany({});
  await StripeWebhookEvent.deleteMany({});

  await upsertUser({
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    name: "مدير النظام",
    role: "admin",
  });
  const employee = await upsertUser({
    email: env.EMPLOYEE_EMAIL,
    password: env.EMPLOYEE_PASSWORD,
    name: ar.employeeSeedName,
    role: "employee",
  });
  const doctorUser = await upsertUser({
    email: SEED_DOCTOR_EMAIL,
    password: DOCTOR_ACCOUNT_PASSWORD,
    name: loadSeedDoctors()[0]?.nameAr ?? "طبيب",
    role: "doctor",
  });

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

  const doctors = await insertDoctors({
    specialtyMap,
    areaMap,
    doctorUserId: doctorUser._id,
  });

  const patient1 = await upsertUser({
    email: "patient1@clinic.test",
    password: PATIENT_ACCOUNT_PASSWORD,
    name: "أحمد محمد علي",
    role: "patient",
  });
  const patient2 = await upsertUser({
    email: "patient2@clinic.test",
    password: PATIENT_ACCOUNT_PASSWORD,
    name: "سارة محمود حسن",
    role: "patient",
  });
  const patients: Record<PatientKey, IUser> = {
    patient1,
    patient2,
  };

  const appointments = await insertAppointments({
    doctors,
    patients,
    employeeId: employee._id,
  });

  await insertClinicalRecords({
    appointments,
    doctors,
    patients,
    doctorUserId: doctorUser._id,
  });

  await insertWebhookEvents();
}

function assertSeedEnvironment(): void {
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
}

async function upsertUser(input: {
  email: string;
  password: string;
  name: string;
  role: "admin" | "employee" | "doctor" | "patient";
}) {
  const email = input.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await User.findOneAndUpdate(
    { email },
    {
      name: input.name,
      email,
      passwordHash,
      role: input.role,
      isActive: true,
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  if (!user) {
    throw new Error(`Failed to upsert user ${email}`);
  }
  return user;
}

async function insertDoctors(input: {
  specialtyMap: Map<string, mongoose.Types.ObjectId>;
  areaMap: Map<string, mongoose.Types.ObjectId>;
  doctorUserId: mongoose.Types.ObjectId;
}) {
  const doctorsData = loadSeedDoctors();
  const timeOffStart = cairoDateOffset(3);
  const timeOffEnd = cairoDateOffset(4);

  const doctorsToInsert = doctorsData.map((doc, index) => {
    const specialtyId = input.specialtyMap.get(doc.specialtyName);
    const areaId = input.areaMap.get(doc.areaName);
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
      timeOff:
        index === 1 ? [{ startDate: timeOffStart, endDate: timeOffEnd }] : [],
      ...(index === 0 ? { userId: input.doctorUserId } : {}),
      isActive: true,
    };
  });

  return Doctor.insertMany(doctorsToInsert);
}

async function insertAppointments(input: {
  doctors: Awaited<ReturnType<typeof insertDoctors>>;
  patients: Record<PatientKey, IUser>;
  employeeId: mongoose.Types.ObjectId;
}): Promise<IAppointment[]> {
  const now = new Date();
  const appointmentDocs: IAppointment[] = [];

  for (let index = 0; index < APPOINTMENT_SPECS.length; index += 1) {
    const spec = APPOINTMENT_SPECS[index];
    const doctor = input.doctors[spec.doctorIndex];
    if (!doctor) {
      throw new Error(`Missing seeded doctor at index ${spec.doctorIndex}`);
    }
    const startsAt = cairoAt(spec.dayOffset, spec.hour, spec.minute ?? 0);
    const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);
    const patient = spec.patient ? input.patients[spec.patient] : undefined;
    const appointment = await Appointment.create({
      code: generateBookingCode(),
      doctor: doctor._id,
      user: patient?._id,
      patientName: patient?.name ?? spec.guestName ?? "مريض",
      patientPhone: spec.guestPhone ?? "01000000000",
      startsAt,
      endsAt,
      status: spec.status,
      checkedInAt: spec.checkedIn ? startsAt : undefined,
      checkedInBy: spec.checkedIn ? input.employeeId : undefined,
      paymentMethod: spec.paymentMethod,
      paymentStatus: spec.paymentStatus,
      cancelledAt:
        spec.status === "cancelled"
          ? spec.dayOffset === 0
            ? now
            : startsAt
          : undefined,
      cancelledBy: spec.status === "cancelled" ? spec.cancelledBy : undefined,
    });

    const paidAt =
      spec.paymentStatus === "paid"
        ? spec.paidToday
          ? now
          : startsAt
        : undefined;
    const refundedAt = spec.paymentStatus === "refunded" ? now : undefined;
    const online = spec.paymentMethod === "online";

    await Payment.create({
      appointmentId: appointment._id,
      method: spec.paymentMethod,
      status: spec.paymentStatus,
      amount: doctor.consultationFee,
      currency: "EGP",
      recordedBy: online ? undefined : input.employeeId,
      stripeSessionId: online ? `cs_seed_${index + 1}` : undefined,
      stripePaymentIntentId: online ? `pi_seed_${index + 1}` : undefined,
      stripeRefundId: refundedAt ? `re_seed_${index + 1}` : undefined,
      paidAt,
      refundedAt,
      expiresAt:
        spec.paymentStatus === "pending" && online
          ? new Date(now.getTime() + 15 * 60 * 1000)
          : undefined,
    });

    appointmentDocs.push(appointment);
  }

  return appointmentDocs;
}

async function insertClinicalRecords(input: {
  appointments: IAppointment[];
  doctors: Awaited<ReturnType<typeof insertDoctors>>;
  patients: Record<PatientKey, IUser>;
  doctorUserId: mongoose.Types.ObjectId;
}): Promise<void> {
  const firstVisitAppointment = input.appointments[0];
  const secondVisitAppointment = input.appointments[1];
  const doctor = input.doctors[0];
  if (!firstVisitAppointment || !secondVisitAppointment || !doctor) {
    throw new Error("Missing appointments or doctor for seeded visits");
  }

  await createVisit({
    appointmentId: firstVisitAppointment._id,
    patientId: input.patients.patient1._id,
    doctorId: doctor._id,
    authorId: input.doctorUserId,
    symptomsAr: "حرارة وسعال منذ ثلاثة أيام",
    diagnosisAr: "التهاب فيروسي في الجهاز التنفسي العلوي",
    notesAr: "راحة وإكثار السوائل",
    prescriptions: [
      {
        medicationAr: "باراسيتامول",
        doseAr: "٥ مل",
        frequencyAr: "كل ٦ ساعات",
        durationDays: 5,
        notesAr: "بعد الأكل",
      },
      {
        medicationAr: "شراب فيتامين سي",
        doseAr: "٥ مل",
        frequencyAr: "مرة يوميًا",
        durationDays: 7,
      },
    ],
  });

  await createVisit({
    appointmentId: secondVisitAppointment._id,
    patientId: input.patients.patient2._id,
    doctorId: doctor._id,
    authorId: input.doctorUserId,
    symptomsAr: "التهاب في الحلق مع صعوبة في البلع",
    diagnosisAr: "التهاب لوزتين بكتيري",
    notesAr: "إكمال المضاد الحيوي حتى النهاية",
    prescriptions: [
      {
        medicationAr: "أموكسيسيلين",
        doseAr: "٢٥٠ ملغ",
        frequencyAr: "كل ٨ ساعات",
        durationDays: 7,
        notesAr: "إكمال الجرعة",
      },
    ],
  });
}

async function createVisit(input: {
  appointmentId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  doctorId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  symptomsAr: string;
  diagnosisAr: string;
  notesAr: string;
  prescriptions: PrescriptionSpec[];
}): Promise<void> {
  const visit = await Visit.create({
    appointmentId: input.appointmentId,
    patientId: input.patientId,
    doctorId: input.doctorId,
    authorId: input.authorId,
    symptomsAr: input.symptomsAr,
    diagnosisAr: input.diagnosisAr,
    notesAr: input.notesAr,
    createdBy: input.authorId,
    updatedBy: input.authorId,
  });

  await Prescription.insertMany(
    input.prescriptions.map((prescription) => ({
      visitId: visit._id,
      ...prescription,
      createdBy: input.authorId,
      updatedBy: input.authorId,
    })),
  );
}

async function insertWebhookEvents(): Promise<void> {
  await StripeWebhookEvent.insertMany([
    {
      eventId: "evt_seed_checkout_completed",
      type: "checkout.session.completed",
      status: "processed",
      processedAt: new Date(),
    },
    {
      eventId: "evt_seed_charge_refunded",
      type: "charge.refunded",
      status: "failed",
      errorMessage: "Seed sample failure",
    },
  ]);
}

function cairoAt(dayOffset: number, hour: number, minute: number): Date {
  return DateTime.now()
    .setZone(CAIRO_ZONE)
    .startOf("day")
    .plus({ days: dayOffset })
    .set({ hour, minute, second: 0, millisecond: 0 })
    .toUTC()
    .toJSDate();
}

function cairoDateOffset(dayOffset: number): string {
  const date = DateTime.now()
    .setZone(CAIRO_ZONE)
    .startOf("day")
    .plus({ days: dayOffset })
    .toISODate();
  if (!date) {
    throw new Error("Failed to build a Cairo date for the seed");
  }
  return date;
}
