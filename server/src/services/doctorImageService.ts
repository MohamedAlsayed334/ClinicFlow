import { Readable } from "node:stream";
import { ar } from "../content/ar.js";
import { Doctor } from "../models/Doctor.js";
import { createNotFoundError } from "../utils/errors.js";
import { resolveDoctorImageUrl } from "../utils/doctorImage.js";
import { isValidObjectId } from "../utils/validation.js";

const CACHE_MAX_AGE_SECONDS = 3600;

export interface DoctorImage {
  contentType: string;
  contentLength?: string;
  body: Readable;
  maxAgeSeconds: number;
}

export async function fetchDoctorImage(doctorId: string): Promise<DoctorImage> {
  if (!isValidObjectId(doctorId)) {
    throw createNotFoundError(ar.imageNotFound);
  }

  const doctor = await Doctor.findById(doctorId)
    .select("imageReference")
    .lean();

  if (!doctor?.imageReference) {
    throw createNotFoundError(ar.imageNotFound);
  }

  const imageUrl = resolveDoctorImageUrl(doctor.imageReference);
  if (!imageUrl) {
    throw createNotFoundError(ar.imageNotFound);
  }

  let response: Response;
  try {
    response = await fetch(imageUrl, { redirect: "error" });
  } catch {
    throw createNotFoundError(ar.imageNotFound);
  }

  if (!response.ok || !response.body) {
    throw createNotFoundError(ar.imageNotFound);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw createNotFoundError(ar.imageNotFound);
  }

  return {
    contentType,
    contentLength: response.headers.get("content-length") ?? undefined,
    body: Readable.fromWeb(
      response.body as unknown as import("node:stream/web").ReadableStream<Uint8Array>,
    ),
    maxAgeSeconds: CACHE_MAX_AGE_SECONDS,
  };
}
