import mongoose, { Document, Schema, Types } from "mongoose";

export type PaymentMethod = "cash" | "online";
export type PaymentStatus =
  "pending" | "paid" | "refund_pending" | "refunded" | "failed";

export interface IPayment extends Document {
  appointmentId: Types.ObjectId;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  currency: string;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  stripeRefundId?: string;
  checkoutUrl?: string;
  expiresAt?: Date;
  paidAt?: Date;
  refundedAt?: Date;
  refundError?: string;
  recordedBy?: Types.ObjectId;
  previousAmount?: number;
  correctedBy?: Types.ObjectId;
  correctedAt?: Date;
  correctionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      index: true,
    },
    method: {
      type: String,
      enum: ["cash", "online"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "paid", "refund_pending", "refunded", "failed"],
      required: true,
    },
    amount: { type: Number, required: true },
    currency: { type: String, required: true, default: "EGP" },
    stripeSessionId: { type: String, required: false },
    stripePaymentIntentId: { type: String, required: false },
    stripeRefundId: { type: String, required: false },
    checkoutUrl: { type: String, required: false },
    expiresAt: { type: Date, required: false },
    paidAt: { type: Date, required: false },
    refundedAt: { type: Date, required: false },
    refundError: { type: String, required: false },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    previousAmount: { type: Number, required: false },
    correctedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    correctedAt: { type: Date, required: false },
    correctionReason: { type: String, required: false },
  },
  { timestamps: true },
);

paymentSchema.index({ stripeSessionId: 1 }, { unique: true, sparse: true });
paymentSchema.index({ stripePaymentIntentId: 1 }, { sparse: true });

export const Payment = mongoose.model<IPayment>("Payment", paymentSchema);
