import mongoose, { Document, Schema, Types } from "mongoose";

export type AppointmentStatus = "confirmed" | "cancelled" | "no_show";
export type PaymentMethod = "cash" | "online";
export type PaymentStatus =
  "pending" | "paid" | "refund_pending" | "refunded" | "failed";
export type CancelledBy = "patient" | "guest" | "employee" | "admin" | "system";

export interface IAppointment extends Document {
  code: string;
  doctor: Types.ObjectId;
  user?: Types.ObjectId;
  patientName: string;
  patientPhone: string;
  bookedBy?: Types.ObjectId;
  startsAt: Date;
  endsAt: Date;
  status: AppointmentStatus;
  checkedInAt?: Date;
  checkedInBy?: Types.ObjectId;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  cancelledAt?: Date;
  cancelledBy?: CancelledBy;
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<IAppointment>(
  {
    code: { type: String, required: true, unique: true, trim: true },
    doctor: {
      type: Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    patientName: { type: String, required: true, trim: true },
    patientPhone: { type: String, required: true, trim: true },
    bookedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["confirmed", "cancelled", "no_show"],
      default: "confirmed",
      required: true,
    },
    checkedInAt: { type: Date, required: false },
    checkedInBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "online"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "refund_pending", "refunded", "failed"],
      default: "pending",
      required: true,
    },
    cancelledAt: { type: Date, required: false },
    cancelledBy: {
      type: String,
      enum: ["patient", "guest", "employee", "admin", "system"],
      required: false,
    },
  },
  { timestamps: true },
);

appointmentSchema.index(
  { doctor: 1, startsAt: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "confirmed" },
  },
);
appointmentSchema.index({ user: 1, startsAt: -1 });
appointmentSchema.index({ patientPhone: 1 });

export const Appointment = mongoose.model<IAppointment>(
  "Appointment",
  appointmentSchema,
);
