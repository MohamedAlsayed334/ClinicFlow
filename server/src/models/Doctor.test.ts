import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "../config/env.js";
import { ar } from "../content/ar.js";
import { Area } from "./Area.js";
import { Doctor } from "./Doctor.js";
import { Specialty } from "./Specialty.js";

const BASE_URL = "https://images.example.com/library/";
let mongoServer: MongoMemoryServer;
const originalBaseUrl = env.DOCTOR_IMAGE_BASE_URL;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  env.DOCTOR_IMAGE_BASE_URL = originalBaseUrl;
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Doctor.deleteMany({});
  await Specialty.deleteMany({});
  await Area.deleteMany({});
  env.DOCTOR_IMAGE_BASE_URL = BASE_URL;
});

let fixtureCounter = 0;

async function doctorInput() {
  fixtureCounter += 1;
  const specialty = await Specialty.create({
    nameAr: `أطفال ${fixtureCounter}`,
  });
  const area = await Area.create({ nameAr: `مدينة نصر ${fixtureCounter}` });
  return {
    nameAr: "د. مريم أحمد",
    titleAr: "طبيبة أطفال",
    specialty: specialty._id,
    area: area._id,
    yearsOfExperience: 8,
    rating: 4.8,
    reviewCount: 120,
    consultationFee: 300,
    clinicName: "عيادة الشفاء",
    clinicAddress: "شارع مكرم عبيد",
    weeklySchedule: [],
  };
}

describe("Doctor.imageReference validation", () => {
  it("accepts a reference under the configured image host", async () => {
    const doctor = await Doctor.create({
      ...(await doctorInput()),
      imageReference: "https://images.example.com/library/doctor-1.png",
    });

    expect(doctor.imageReference).toBe(
      "https://images.example.com/library/doctor-1.png",
    );
  });

  it("accepts a relative reference under the configured base path", async () => {
    const doctor = await Doctor.create({
      ...(await doctorInput()),
      imageReference: "doctor-2.png",
    });

    expect(doctor.imageReference).toBe("doctor-2.png");
  });

  it("rejects a reference from another host with an Arabic message", async () => {
    await expect(
      Doctor.create({
        ...(await doctorInput()),
        imageReference: "https://evil.example.com/doctor.png",
      }),
    ).rejects.toMatchObject({
      name: "ValidationError",
      errors: { imageReference: { message: ar.invalidImageReference } },
    });
  });

  it("rejects protocol-relative and credentialed references", async () => {
    await expect(
      Doctor.create({
        ...(await doctorInput()),
        imageReference: "//evil.example.com/doctor.png",
      }),
    ).rejects.toMatchObject({ name: "ValidationError" });

    await expect(
      Doctor.create({
        ...(await doctorInput()),
        imageReference: "https://user:pass@images.example.com/library/x.png",
      }),
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("allows no image and rejects references when no base URL is configured", async () => {
    const withoutImage = await Doctor.create(await doctorInput());
    expect(withoutImage.imageReference).toBeNull();

    env.DOCTOR_IMAGE_BASE_URL = "";
    await expect(
      Doctor.create({
        ...(await doctorInput()),
        imageReference: "https://images.example.com/library/x.png",
      }),
    ).rejects.toMatchObject({ name: "ValidationError" });
  });
});
