import mongoose, { Document, Schema, Types } from "mongoose";
import { ar } from "../content/ar.js";
import { resolveDoctorImageUrl } from "../utils/doctorImage.js";

export interface IWeeklyScheduleEntry {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface ITimeOffEntry {
  startDate: string; // YYYY-MM-DD Cairo date
  endDate: string; // YYYY-MM-DD Cairo date, inclusive
}

export interface IDoctor extends Document {
  nameAr: string;
  titleAr: string;
  userId?: Types.ObjectId;
  specialty: Types.ObjectId;
  area: Types.ObjectId;
  yearsOfExperience: number;
  rating: number;
  reviewCount: number;
  consultationFee: number;
  clinicName: string;
  clinicAddress: string;
  imageReference?: string | null;
  weeklySchedule: IWeeklyScheduleEntry[];
  timeOff: ITimeOffEntry[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const weeklyScheduleEntrySchema = new Schema<IWeeklyScheduleEntry>(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
  },
  { _id: false },
);

const timeOffEntrySchema = new Schema<ITimeOffEntry>(
  {
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
  },
  { _id: false },
);

const doctorSchema = new Schema<IDoctor>(
  {
    nameAr: { type: String, required: true, trim: true },
    titleAr: { type: String, required: true, trim: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    specialty: {
      type: Schema.Types.ObjectId,
      ref: "Specialty",
      required: true,
    },
    area: {
      type: Schema.Types.ObjectId,
      ref: "Area",
      required: true,
    },
    yearsOfExperience: { type: Number, required: true, min: 0 },
    rating: { type: Number, required: true, min: 0, max: 5 },
    reviewCount: { type: Number, required: true, min: 0 },
    consultationFee: { type: Number, required: true, min: 0 },
    clinicName: { type: String, required: true, trim: true },
    clinicAddress: { type: String, required: true, trim: true },
    imageReference: {
      type: String,
      required: false,
      default: null,
      validate: {
        validator: (value: string | null) =>
          value === null || resolveDoctorImageUrl(value) !== null,
        message: ar.invalidImageReference,
      },
    },
    weeklySchedule: { type: [weeklyScheduleEntrySchema], default: [] },
    timeOff: { type: [timeOffEntrySchema], default: [] },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

doctorSchema.index({ userId: 1 }, { unique: true, sparse: true });

export const Doctor = mongoose.model<IDoctor>("Doctor", doctorSchema);
