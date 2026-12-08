import mongoose, { Document, Schema } from "mongoose";

export type UserRole = "patient" | "doctor" | "employee" | "admin";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["patient", "doctor", "employee", "admin"],
      default: "patient",
      required: true,
    },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

export const User = mongoose.model<IUser>("User", userSchema);
