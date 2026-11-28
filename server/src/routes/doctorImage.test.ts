import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import request from "supertest";
import mongoose, { Types } from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "../config/env.js";
import { createApp } from "../app.js";
import { Area } from "../models/Area.js";
import { Doctor } from "../models/Doctor.js";
import { Specialty } from "../models/Specialty.js";

const BASE_URL = "https://images.example.com/library/";
const PNG_BYTES = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
let mongoServer: MongoMemoryServer;
let api: ReturnType<typeof createApp>;
let fetchMock: ReturnType<typeof vi.fn>;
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
  api = createApp();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function createDoctor(imageReference?: string) {
  const specialty = await Specialty.create({ nameAr: "أطفال" });
  const area = await Area.create({ nameAr: "مدينة نصر" });
  return Doctor.create({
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
    imageReference: imageReference ?? null,
  });
}

function imageResponse(
  body: Uint8Array,
  contentType: string,
  status = 200,
): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": contentType },
  });
}

describe("GET /api/doctors/:id/image", () => {
  it("streams an allowlisted image with a cacheable content type", async () => {
    const doctor = await createDoctor(
      "https://images.example.com/library/doctor-1.png",
    );
    fetchMock.mockResolvedValue(imageResponse(PNG_BYTES, "image/png"));

    const res = await request(api).get(
      `/api/doctors/${String(doctor._id)}/image`,
    );

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/image\/png/);
    expect(res.headers["cache-control"]).toMatch(/max-age/);
    expect(Buffer.isBuffer(res.body)).toBe(true);
    expect(res.body.equals(PNG_BYTES)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://images.example.com/library/doctor-1.png",
    );
  });

  it("returns 404 without fetching when the doctor has no image", async () => {
    const doctor = await createDoctor();

    const res = await request(api).get(
      `/api/doctors/${String(doctor._id)}/image`,
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 for malformed or unknown doctor ids", async () => {
    const malformed = await request(api).get("/api/doctors/bad-id/image");
    const unknown = await request(api).get(
      `/api/doctors/${String(new Types.ObjectId())}/image`,
    );

    expect(malformed.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 for an upstream missing image or non-image response", async () => {
    const doctor = await createDoctor(
      "https://images.example.com/library/x.png",
    );
    fetchMock
      .mockResolvedValueOnce(imageResponse(PNG_BYTES, "image/png", 404))
      .mockResolvedValueOnce(imageResponse(PNG_BYTES, "text/html"));

    const missing = await request(api).get(
      `/api/doctors/${String(doctor._id)}/image`,
    );
    const notAnImage = await request(api).get(
      `/api/doctors/${String(doctor._id)}/image`,
    );

    expect(missing.status).toBe(404);
    expect(notAnImage.status).toBe(404);
  });

  it("never fetches a stored reference outside the allowlisted host", async () => {
    const doctor = await createDoctor(
      "https://images.example.com/library/x.png",
    );
    await Doctor.updateOne(
      { _id: doctor._id },
      { $set: { imageReference: "https://evil.example.com/x.png" } },
    );

    const res = await request(api).get(
      `/api/doctors/${String(doctor._id)}/image`,
    );

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 when the external image host is unreachable", async () => {
    const doctor = await createDoctor(
      "https://images.example.com/library/x.png",
    );
    fetchMock.mockRejectedValue(new Error("network failure"));

    const res = await request(api).get(
      `/api/doctors/${String(doctor._id)}/image`,
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("doctor DTO image URL", () => {
  it("exposes only the proxy path and never the external host", async () => {
    const doctor = await createDoctor(
      "https://images.example.com/library/doctor-1.png",
    );

    const detail = await request(api).get(`/api/doctors/${String(doctor._id)}`);
    const list = await request(api).get("/api/doctors");

    expect(detail.status).toBe(200);
    expect(detail.body.imageUrl).toBe(
      `/api/doctors/${String(doctor._id)}/image`,
    );
    expect(JSON.stringify(detail.body)).not.toContain("images.example.com");
    expect(list.status).toBe(200);
    expect(list.body.items[0].imageUrl).toBe(
      `/api/doctors/${String(doctor._id)}/image`,
    );
    expect(JSON.stringify(list.body)).not.toContain("images.example.com");
  });
});
