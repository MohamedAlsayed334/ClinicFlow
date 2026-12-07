import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const MIN_JWT_SECRET_LENGTH = 32;

export function readJwtSecret(value: string | undefined): string {
  const secret = value?.trim() ?? "";
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be set and at least ${MIN_JWT_SECRET_LENGTH} characters long`,
    );
  }
  return secret;
}

export function readTrustProxy(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "true";
}

export const env = {
  PORT: parseInt(process.env.PORT || "4000", 10),
  MONGODB_URI:
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/clinicflow",
  JWT_SECRET: readJwtSecret(process.env.JWT_SECRET),
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || "",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
  NODE_ENV: process.env.NODE_ENV || "development",
  TRUST_PROXY: readTrustProxy(process.env.TRUST_PROXY),
};
