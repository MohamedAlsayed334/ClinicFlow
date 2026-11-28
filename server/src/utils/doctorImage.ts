import { env } from "../config/env.js";

const ALLOWED_PROTOCOLS = ["http:", "https:"];

export function resolveDoctorImageUrl(reference: string): string | null {
  const value = reference.trim();
  if (!value || !env.DOCTOR_IMAGE_BASE_URL) {
    return null;
  }

  let base: URL;
  let resolved: URL;
  try {
    base = new URL(env.DOCTOR_IMAGE_BASE_URL);
    resolved = new URL(value, base);
  } catch {
    return null;
  }

  if (
    !ALLOWED_PROTOCOLS.includes(base.protocol) ||
    base.protocol !== resolved.protocol ||
    base.host !== resolved.host ||
    base.username ||
    base.password ||
    resolved.username ||
    resolved.password
  ) {
    return null;
  }

  const basePath = base.pathname.replace(/\/+$/, "");
  if (
    basePath &&
    resolved.pathname !== basePath &&
    !resolved.pathname.startsWith(`${basePath}/`)
  ) {
    return null;
  }

  return resolved.toString();
}
