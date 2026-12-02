import mongoose, { Document, Schema } from "mongoose";

export type StripeWebhookEventStatus = "processing" | "processed" | "failed";

export interface IStripeWebhookEvent extends Document {
  eventId: string;
  type: string;
  status: StripeWebhookEventStatus;
  processedAt?: Date;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const stripeWebhookEventSchema = new Schema<IStripeWebhookEvent>(
  {
    eventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    status: {
      type: String,
      enum: ["processing", "processed", "failed"],
      required: true,
    },
    processedAt: { type: Date, required: false },
    errorMessage: { type: String, required: false },
  },
  { timestamps: true },
);

export const StripeWebhookEvent = mongoose.model<IStripeWebhookEvent>(
  "StripeWebhookEvent",
  stripeWebhookEventSchema,
);
