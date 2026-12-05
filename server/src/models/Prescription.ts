import mongoose, { Document, Schema, Types } from "mongoose";

export interface IPrescription extends Document {
  visitId: Types.ObjectId;
  medicationAr: string;
  doseAr: string;
  frequencyAr: string;
  durationDays: number;
  notesAr?: string;
  createdBy: Types.ObjectId;
  updatedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionSchema = new Schema<IPrescription>(
  {
    visitId: {
      type: Schema.Types.ObjectId,
      ref: "Visit",
      required: true,
      index: true,
    },
    medicationAr: { type: String, required: true, trim: true },
    doseAr: { type: String, required: true, trim: true },
    frequencyAr: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1, max: 365 },
    notesAr: { type: String, required: false, trim: true },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

export const Prescription = mongoose.model<IPrescription>(
  "Prescription",
  prescriptionSchema,
);
