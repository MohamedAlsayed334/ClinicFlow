import bcrypt from "bcrypt";
import { connectDb } from "../src/config/db.js";
import { ar } from "../src/content/ar.js";
import { User } from "../src/models/User.js";

export interface StaffCreateOptions {
  name?: string;
  email: string;
  password: string;
}

export async function runStaffCreate(
  options: StaffCreateOptions,
): Promise<{ id: string; email: string; name: string; role: "employee" }> {
  await connectDb();
  const email = options.email.trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new Error("EMAIL_EXISTS");
  }
  const passwordHash = await bcrypt.hash(options.password, 10);
  const user = await User.create({
    name: options.name?.trim() || ar.employeeSeedName,
    email,
    passwordHash,
    role: "employee",
    isActive: true,
  });
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: "employee",
  };
}
