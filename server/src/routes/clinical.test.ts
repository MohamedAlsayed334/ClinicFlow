import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import mongoose, { Types } from "mongoose";
import { DateTime } from "luxon";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { User, UserRole } from "../models/User.js";
import { Doctor } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";
import { Area } from "../models/Area.js";
import { Appointment } from "../models/Appointment.js";
import { Payment } from "../models/Payment.js";
import { Visit } from "../models/Visit.js";
import { Prescription } from "../models/Prescription.js";

const PASSWORD = "StrongPass123";
const PHONE = "01012345678";

let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Area.deleteMany({});
  await Appointment.deleteMany({});
  await Payment.deleteMany({});
  await Visit.deleteMany({});
  await Prescription.deleteMany({});
  api = createApp();
});

async function createUser(email: string, role: UserRole) {
  return User.create({
    name: "مستخدم",
    email,
    role,
    passwordHash: await bcrypt.hash(PASSWORD, 10),
  });
}

let doctorFixtureCounter = 0;

async function createDoctorProfile(userId?: Types.ObjectId) {
  doctorFixtureCounter += 1;
  const specialty = await Specialty.create({
    nameAr: `أطفال ${doctorFixtureCounter}`,
  });
  const area = await Area.create({
    nameAr: `مدينة نصر ${doctorFixtureCounter}`,
  });
  return Doctor.create({
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    userId,
    specialty: specialty._id,
    area: area._id,
    yearsOfExperience: 8,
    rating: 4.8,
    reviewCount: 120,
    consultationFee: 300,
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    weeklySchedule: [],
  });
}

function cairoAt(dayOffset: number, hour: number): Date {
  return DateTime.now()
    .setZone("Africa/Cairo")
    .startOf("day")
    .plus({ days: dayOffset, hours: hour })
    .toUTC()
    .toJSDate();
}

async function createAppointment(input: {
  doctorId: Types.ObjectId;
  code: string;
  dayOffset: number;
  hour: number;
  userId?: Types.ObjectId;
  phone?: string;
  checkedInAt?: Date;
}) {
  const startsAt = cairoAt(input.dayOffset, input.hour);
  const checkedInAt = input.checkedInAt;
  return Appointment.create({
    code: input.code,
    doctor: input.doctorId,
    user: input.userId,
    patientName: "مريض العيادة",
    patientPhone: input.phone ?? PHONE,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
    status: "confirmed",
    paymentMethod: "cash",
    paymentStatus: "pending",
    checkedInAt,
  });
}

async function agentFor(email: string) {
  const agent = request.agent(api);
  await agent.post("/api/auth/login").send({ email, password: PASSWORD });
  return agent;
}

async function createVisitFor(input: {
  appointmentId: Types.ObjectId;
  patientId?: Types.ObjectId;
  doctorId: Types.ObjectId;
  authorId: Types.ObjectId;
}) {
  return Visit.create({
    appointmentId: input.appointmentId,
    patientId: input.patientId,
    doctorId: input.doctorId,
    authorId: input.authorId,
    symptomsAr: "صداع",
    diagnosisAr: "صداع توتري",
    notesAr: "نصيحة بالراحة",
    createdBy: input.authorId,
    updatedBy: input.authorId,
  });
}

describe("GET /api/doctor/appointments", () => {
  it("returns only the authenticated doctor's assigned appointments", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const otherDoctorUser = await createUser("doctor2@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    const otherDoctor = await createDoctorProfile(otherDoctorUser._id);
    await createAppointment({
      doctorId: doctor._id,
      code: "MINEAAAA",
      dayOffset: 1,
      hour: 10,
    });
    await createAppointment({
      doctorId: otherDoctor._id,
      code: "OTHERAAA",
      dayOffset: 1,
      hour: 11,
    });

    const res = await agentFor("doctor1@example.com").then((agent) =>
      agent.get("/api/doctor/appointments"),
    );

    expect(res.status).toBe(200);
    expect(
      res.body.upcoming.map((item: { code: string }) => item.code),
    ).toEqual(["MINEAAAA"]);
    expect(res.body.today).toEqual([]);
  });

  it("rejects patients, employees and admins", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    await createDoctorProfile(doctorUser._id);
    await createUser("patient@example.com", "patient");
    await createUser("employee@example.com", "employee");
    await createUser("admin@example.com", "admin");

    const unauthenticated = await request(api).get("/api/doctor/appointments");
    const patient = await agentFor("patient@example.com").then((agent) =>
      agent.get("/api/doctor/appointments"),
    );
    const employee = await agentFor("employee@example.com").then((agent) =>
      agent.get("/api/doctor/appointments"),
    );
    const admin = await agentFor("admin@example.com").then((agent) =>
      agent.get("/api/doctor/appointments"),
    );

    expect(unauthenticated.status).toBe(401);
    expect(patient.status).toBe(403);
    expect(employee.status).toBe(403);
    expect(admin.status).toBe(403);
  });
});

describe("GET /api/doctor/patients/:patientId/history", () => {
  it("returns the history of a patient assigned to the doctor", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    const patient = await createUser("patient@example.com", "patient");
    const appointment = await createAppointment({
      doctorId: doctor._id,
      code: "HISTAAAA",
      dayOffset: -2,
      hour: 10,
      userId: patient._id,
      checkedInAt: cairoAt(-2, 10),
    });
    await createVisitFor({
      appointmentId: appointment._id,
      patientId: patient._id,
      doctorId: doctor._id,
      authorId: doctorUser._id,
    });

    const res = await agentFor("doctor1@example.com").then((agent) =>
      agent.get(`/api/doctor/patients/${String(patient._id)}/history`),
    );

    expect(res.status).toBe(200);
    expect(res.body.patient).toEqual({
      id: String(patient._id),
      name: "مريض العيادة",
      phone: PHONE,
    });
    expect(res.body.appointments).toHaveLength(1);
    expect(res.body.visits).toHaveLength(1);
    expect(res.body.prescriptions).toEqual([]);
  });

  it("returns 404 for a patient never assigned to the doctor or an invalid key", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const otherDoctorUser = await createUser("doctor2@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    const otherDoctor = await createDoctorProfile(otherDoctorUser._id);
    const patient = await createUser("patient@example.com", "patient");
    await createAppointment({
      doctorId: otherDoctor._id,
      code: "NOTMINEA",
      dayOffset: -1,
      hour: 10,
      userId: patient._id,
    });

    const agent = await agentFor("doctor1@example.com");
    const unrelated = await agent.get(
      `/api/doctor/patients/${String(patient._id)}/history`,
    );
    const malformed = await agent.get("/api/doctor/patients/not-a-key/history");

    expect(unrelated.status).toBe(404);
    expect(unrelated.body.error.code).toBe("NOT_FOUND");
    expect(malformed.status).toBe(404);
    expect(doctor._id).toBeDefined();
  });
});

describe("POST /api/doctor/appointments/:code/visits", () => {
  it("creates a visit for the doctor's own checked-in appointment", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    const patient = await createUser("patient@example.com", "patient");
    await createAppointment({
      doctorId: doctor._id,
      code: "VISITAAA",
      dayOffset: -1,
      hour: 10,
      userId: patient._id,
      checkedInAt: cairoAt(-1, 10),
    });

    const res = await agentFor("doctor1@example.com").then((agent) =>
      agent.post("/api/doctor/appointments/VISITAAA/visits").send({
        symptomsAr: "حمى وسعال",
        diagnosisAr: "التهاب حلق",
        notesAr: "مضاد حيوي لمدة أسبوع",
      }),
    );

    expect(res.status).toBe(201);
    expect(res.body.visit).toMatchObject({
      patientId: String(patient._id),
      doctorId: String(doctor._id),
      authorId: String(doctorUser._id),
      symptomsAr: "حمى وسعال",
      diagnosisAr: "التهاب حلق",
      notesAr: "مضاد حيوي لمدة أسبوع",
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it("rejects an appointment that is not checked in", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    await createAppointment({
      doctorId: doctor._id,
      code: "NOCHECKN",
      dayOffset: 1,
      hour: 10,
    });

    const res = await agentFor("doctor1@example.com").then((agent) =>
      agent.post("/api/doctor/appointments/NOCHECKN/visits").send({
        symptomsAr: "حمى",
        diagnosisAr: "التهاب حلق",
      }),
    );

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("NOT_CHECKED_IN");
  });

  it("rejects another doctor's appointment and non-doctor roles", async () => {
    const otherDoctorUser = await createUser("doctor2@example.com", "doctor");
    const otherDoctor = await createDoctorProfile(otherDoctorUser._id);
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    await createDoctorProfile(doctorUser._id);
    await createUser("employee@example.com", "employee");
    await createUser("admin@example.com", "admin");
    await createAppointment({
      doctorId: otherDoctor._id,
      code: "OWNEDOTH",
      dayOffset: -1,
      hour: 10,
      checkedInAt: cairoAt(-1, 10),
    });
    const body = { symptomsAr: "حمى", diagnosisAr: "التهاب حلق" };

    const otherDoctorRes = await agentFor("doctor1@example.com").then((agent) =>
      agent.post("/api/doctor/appointments/OWNEDOTH/visits").send(body),
    );
    const employee = await agentFor("employee@example.com").then((agent) =>
      agent.post("/api/doctor/appointments/OWNEDOTH/visits").send(body),
    );
    const admin = await agentFor("admin@example.com").then((agent) =>
      agent.post("/api/doctor/appointments/OWNEDOTH/visits").send(body),
    );

    expect(otherDoctorRes.status).toBe(403);
    expect(employee.status).toBe(403);
    expect(admin.status).toBe(403);
  });

  it("returns field errors when required text is missing", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    await createAppointment({
      doctorId: doctor._id,
      code: "EMPTYVIS",
      dayOffset: -1,
      hour: 10,
      checkedInAt: cairoAt(-1, 10),
    });

    const res = await agentFor("doctor1@example.com").then((agent) =>
      agent
        .post("/api/doctor/appointments/EMPTYVIS/visits")
        .send({ symptomsAr: "", diagnosisAr: "" }),
    );

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toHaveProperty("symptomsAr");
    expect(res.body.error.fields).toHaveProperty("diagnosisAr");
  });
});

describe("PATCH /api/doctor/visits/:visitId", () => {
  it("lets only the authoring doctor edit a visit", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const otherDoctorUser = await createUser("doctor2@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    await createDoctorProfile(otherDoctorUser._id);
    const patient = await createUser("patient@example.com", "patient");
    const appointment = await createAppointment({
      doctorId: doctor._id,
      code: "PATCHAAA",
      dayOffset: -1,
      hour: 10,
      userId: patient._id,
      checkedInAt: cairoAt(-1, 10),
    });
    const visit = await createVisitFor({
      appointmentId: appointment._id,
      patientId: patient._id,
      doctorId: doctor._id,
      authorId: doctorUser._id,
    });

    const author = await agentFor("doctor1@example.com").then((agent) =>
      agent
        .patch(`/api/doctor/visits/${String(visit._id)}`)
        .send({ diagnosisAr: "التهاب حلق بكتيري" }),
    );
    const otherDoctor = await agentFor("doctor2@example.com").then((agent) =>
      agent
        .patch(`/api/doctor/visits/${String(visit._id)}`)
        .send({ diagnosisAr: "تشخيص آخر" }),
    );

    expect(author.status).toBe(200);
    expect(author.body.visit.diagnosisAr).toBe("التهاب حلق بكتيري");
    expect(otherDoctor.status).toBe(403);

    const stored = await Visit.findById(visit._id);
    expect(stored?.diagnosisAr).toBe("التهاب حلق بكتيري");
    expect(String(stored?.createdBy)).toBe(String(doctorUser._id));
  });

  it("returns 404 for an unknown visit id", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    await createDoctorProfile(doctorUser._id);

    const res = await agentFor("doctor1@example.com").then((agent) =>
      agent
        .patch(`/api/doctor/visits/${String(new Types.ObjectId())}`)
        .send({ diagnosisAr: "تشخيص" }),
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("POST /api/doctor/visits/:visitId/prescriptions", () => {
  it("attaches a prescription to a visit owned by the doctor", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    const patient = await createUser("patient@example.com", "patient");
    const appointment = await createAppointment({
      doctorId: doctor._id,
      code: "PRESCAAA",
      dayOffset: -1,
      hour: 10,
      userId: patient._id,
      checkedInAt: cairoAt(-1, 10),
    });
    const visit = await createVisitFor({
      appointmentId: appointment._id,
      patientId: patient._id,
      doctorId: doctor._id,
      authorId: doctorUser._id,
    });

    const res = await agentFor("doctor1@example.com").then((agent) =>
      agent.post(`/api/doctor/visits/${String(visit._id)}/prescriptions`).send({
        medicationAr: "أموكسيسيلين",
        doseAr: "500 مجم",
        frequencyAr: "3 مرات يومياً",
        durationDays: 7,
      }),
    );

    expect(res.status).toBe(201);
    expect(res.body.prescription).toMatchObject({
      visitId: String(visit._id),
      medicationAr: "أموكسيسيلين",
      doseAr: "500 مجم",
      frequencyAr: "3 مرات يومياً",
      durationDays: 7,
    });
  });

  it("rejects another doctor and returns field errors for missing medication data", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const otherDoctorUser = await createUser("doctor2@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    await createDoctorProfile(otherDoctorUser._id);
    const appointment = await createAppointment({
      doctorId: doctor._id,
      code: "PRESCFAIL",
      dayOffset: -1,
      hour: 10,
      checkedInAt: cairoAt(-1, 10),
    });
    const visit = await createVisitFor({
      appointmentId: appointment._id,
      doctorId: doctor._id,
      authorId: doctorUser._id,
    });
    const body = {
      medicationAr: "أموكسيسيلين",
      doseAr: "500 مجم",
      frequencyAr: "3 مرات يومياً",
      durationDays: 7,
    };

    const otherDoctor = await agentFor("doctor2@example.com").then((agent) =>
      agent
        .post(`/api/doctor/visits/${String(visit._id)}/prescriptions`)
        .send(body),
    );
    const invalid = await agentFor("doctor1@example.com").then((agent) =>
      agent
        .post(`/api/doctor/visits/${String(visit._id)}/prescriptions`)
        .send({ durationDays: 0 }),
    );

    expect(otherDoctor.status).toBe(403);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    expect(invalid.body.error.fields).toHaveProperty("medicationAr");
    expect(invalid.body.error.fields).toHaveProperty("doseAr");
    expect(invalid.body.error.fields).toHaveProperty("frequencyAr");
    expect(invalid.body.error.fields).toHaveProperty("durationDays");
  });
});

describe("GET /api/me/records", () => {
  it("returns only the patient's own visits in descending date order", async () => {
    const doctorUser = await createUser("doctor1@example.com", "doctor");
    const doctor = await createDoctorProfile(doctorUser._id);
    const patient = await createUser("patient@example.com", "patient");
    const otherPatient = await createUser("other@example.com", "patient");

    const older = await createAppointment({
      doctorId: doctor._id,
      code: "OLDERAAA",
      dayOffset: -20,
      hour: 10,
      userId: patient._id,
      checkedInAt: cairoAt(-20, 10),
    });
    const newer = await createAppointment({
      doctorId: doctor._id,
      code: "NEWERAAA",
      dayOffset: -2,
      hour: 10,
      userId: patient._id,
      checkedInAt: cairoAt(-2, 10),
    });
    const foreign = await createAppointment({
      doctorId: doctor._id,
      code: "FORENAAA",
      dayOffset: -1,
      hour: 10,
      userId: otherPatient._id,
      checkedInAt: cairoAt(-1, 10),
    });

    await createVisitFor({
      appointmentId: older._id,
      patientId: patient._id,
      doctorId: doctor._id,
      authorId: doctorUser._id,
    });
    const newerVisit = await createVisitFor({
      appointmentId: newer._id,
      patientId: patient._id,
      doctorId: doctor._id,
      authorId: doctorUser._id,
    });
    await createVisitFor({
      appointmentId: foreign._id,
      patientId: otherPatient._id,
      doctorId: doctor._id,
      authorId: doctorUser._id,
    });
    await Prescription.create({
      visitId: newerVisit._id,
      medicationAr: "باراسيتامول",
      doseAr: "500 مجم",
      frequencyAr: "مرتين يومياً",
      durationDays: 3,
      createdBy: doctorUser._id,
      updatedBy: doctorUser._id,
    });

    const res = await agentFor("patient@example.com").then((agent) =>
      agent.get("/api/me/records"),
    );

    expect(res.status).toBe(200);
    expect(
      res.body.records.map(
        (item: { appointment: { code: string } }) => item.appointment.code,
      ),
    ).toEqual(["NEWERAAA", "OLDERAAA"]);
    expect(res.body.records[0].prescriptions).toHaveLength(1);
    expect(res.body.records[0].visit.patientId).toBe(String(patient._id));
    expect(res.body.records[0].appointment.doctor.nameAr).toBe("د. مريم أحمد");
  });

  it("returns an empty list for a patient with no records and rejects staff roles", async () => {
    await createUser("patient@example.com", "patient");
    await createUser("employee@example.com", "employee");
    await createUser("admin@example.com", "admin");
    await createUser("doctor@example.com", "doctor");

    const patient = await agentFor("patient@example.com").then((agent) =>
      agent.get("/api/me/records"),
    );
    const employee = await agentFor("employee@example.com").then((agent) =>
      agent.get("/api/me/records"),
    );
    const admin = await agentFor("admin@example.com").then((agent) =>
      agent.get("/api/me/records"),
    );
    const doctor = await agentFor("doctor@example.com").then((agent) =>
      agent.get("/api/me/records"),
    );

    expect(patient.status).toBe(200);
    expect(patient.body.records).toEqual([]);
    expect(employee.status).toBe(403);
    expect(admin.status).toBe(403);
    expect(doctor.status).toBe(403);
  });
});
