import { apiFetch } from "./client";
import type { CheckoutSessionResponse } from "./types";

export async function createCheckoutSession(
  appointmentId: string,
  code: string,
): Promise<CheckoutSessionResponse> {
  return apiFetch<CheckoutSessionResponse>("/payments/checkout", {
    method: "POST",
    body: JSON.stringify({ appointmentId, code }),
  });
}
