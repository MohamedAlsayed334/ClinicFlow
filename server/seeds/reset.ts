import { connectDb } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { User } from "../src/models/User.js";
import { Area } from "../src/models/Area.js";
import { Appointment } from "../src/models/Appointment.js";
import { Doctor } from "../src/models/Doctor.js";
import { Payment } from "../src/models/Payment.js";
import { Prescription } from "../src/models/Prescription.js";
import { Specialty } from "../src/models/Specialty.js";
import { StripeWebhookEvent } from "../src/models/StripeWebhookEvent.js";
import { Visit } from "../src/models/Visit.js";

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "mongo:27017"];

export function isLocalMongoUri(uri: string): boolean {
  return LOCAL_HOSTS.some((host) => uri.includes(host));
}

export async function runDbReset(
  options: { force?: boolean } = {},
): Promise<void> {
  if (!isLocalMongoUri(env.MONGODB_URI) && !options.force) {
    throw new Error(
      "Refusing to reset a non-local MongoDB URI without --force. Set a local MONGODB_URI or pass --force explicitly.",
    );
  }
  await connectDb();
  await Promise.all([
    Prescription.deleteMany({}),
    Visit.deleteMany({}),
    Payment.deleteMany({}),
    Appointment.deleteMany({}),
    Doctor.deleteMany({}),
    Specialty.deleteMany({}),
    Area.deleteMany({}),
    StripeWebhookEvent.deleteMany({}),
    User.deleteMany({}),
  ]);
}
