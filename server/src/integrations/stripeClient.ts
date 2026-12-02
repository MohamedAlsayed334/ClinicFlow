import Stripe from "stripe";
import { env } from "../config/env.js";

export interface CheckoutSessionResult {
  id: string;
  url: string;
  paymentIntentId: string | null;
  expiresAt: Date | null;
}

export interface RefundResult {
  id: string;
  status: string;
}

export interface StripeGateway {
  createCheckoutSession: (input: {
    amount: number;
    appointmentId: string;
    code: string;
  }) => Promise<CheckoutSessionResult>;
  retrieveCheckoutSession: (
    sessionId: string,
  ) => Promise<CheckoutSessionResult>;
  createRefund: (input: { paymentIntentId: string }) => Promise<RefundResult>;
  constructWebhookEvent: (
    rawBody: Buffer,
    signature: string,
    secret: string,
  ) => Stripe.Event;
}

let stripeInstance: Stripe | null = null;

function getStripe(): Stripe {
  if (stripeInstance) {
    return stripeInstance;
  }
  stripeInstance = new Stripe(env.STRIPE_SECRET_KEY);
  return stripeInstance;
}

function toAmountInPiasters(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("INVALID_AMOUNT");
  }
  const piasters = Math.round(amount * 100);
  if (!Number.isSafeInteger(piasters) || piasters <= 0) {
    throw new Error("INVALID_AMOUNT");
  }
  return piasters;
}

function mapSession(session: Stripe.Checkout.Session): CheckoutSessionResult {
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);
  return {
    id: session.id,
    url: typeof session.url === "string" ? session.url : "",
    paymentIntentId,
    expiresAt:
      typeof session.expires_at === "number"
        ? new Date(session.expires_at * 1000)
        : null,
  };
}

const liveGateway: StripeGateway = {
  async createCheckoutSession(input) {
    const stripe = getStripe();
    const amount = toAmountInPiasters(input.amount);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      currency: "egp",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "egp",
            unit_amount: amount,
            product_data: {
              name: "Clinic appointment",
            },
          },
        },
      ],
      success_url: `${env.CLIENT_ORIGIN}/booking/${input.code}?checkout=success`,
      cancel_url: `${env.CLIENT_ORIGIN}/booking/${input.code}?checkout=cancel`,
      metadata: {
        appointmentId: input.appointmentId,
        code: input.code,
      },
    });
    const mapped = mapSession(session);
    if (!mapped.url) {
      throw new Error("MISSING_CHECKOUT_URL");
    }
    return mapped;
  },
  async retrieveCheckoutSession(sessionId) {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return mapSession(session);
  },
  async createRefund(input) {
    const stripe = getStripe();
    const refund = await stripe.refunds.create({
      payment_intent: input.paymentIntentId,
    });
    return { id: refund.id, status: refund.status ?? "unknown" };
  },
  constructWebhookEvent(rawBody, signature, secret) {
    return Stripe.webhooks.constructEvent(rawBody, signature, secret);
  },
};

let activeGateway: StripeGateway = liveGateway;

export function setStripeGateway(gateway: StripeGateway | null): void {
  activeGateway = gateway ?? liveGateway;
}

export function getStripeGateway(): StripeGateway {
  return activeGateway;
}
