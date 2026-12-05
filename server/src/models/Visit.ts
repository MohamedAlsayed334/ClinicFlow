import mongoose, { Document, Schema, Types } from "mongoose";

export interface IVisit extends Document {
  appointmentId: Types.ObjectId;
  patientId?: Types.ObjectId;
  doctorId: Types.ObjectId;
  authorId: Types.ObjectId;
  symptomsAr: string;
  diagnosisAr: string;
  notesAr: string;
  createdBy: Types.ObjectId;
  updatedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const visitSchema = new Schema<IVisit>(
  {
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    symptomsAr: { type: String, required: true, trim: true },
    diagnosisAr: { type: String, required: true, trim: true },
    notesAr: { type: String, default: "", trim: true },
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

visitSchema.index({ patientId: 1, createdAt: -1 });

export const Visit = mongoose.model<IVisit>("Visit", visitSchema);
