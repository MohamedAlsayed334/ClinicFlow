import { useState } from "react";
import { createCheckoutSession } from "../api/paymentsApi";
import type { AppointmentDto } from "../api/types";
import { ar } from "../content/ar";
import { redirectToExternal } from "../utils/navigation";
import { Alert } from "./Alert";
import { Button } from "./Button";

interface OnlinePaymentActionProps {
  appointment: AppointmentDto;
  className?: string;
}

function canStartCheckout(appointment: AppointmentDto): boolean {
  return (
    appointment.status === "confirmed" &&
    appointment.paymentMethod === "online" &&
    (appointment.paymentStatus === "pending" ||
      appointment.paymentStatus === "failed")
  );
}

export function OnlinePaymentAction({
  appointment,
  className = "",
}: OnlinePaymentActionProps) {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canStartCheckout(appointment)) {
    return null;
  }

  const isRetry = appointment.paymentStatus === "failed";

  const handleStart = async () => {
    setStarting(true);
    setError(null);
    try {
      const session = await createCheckoutSession(
        appointment.id,
        appointment.code,
      );
      redirectToExternal(session.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : ar.common.unexpectedError);
      setStarting(false);
    }
  };

  return (
    <div className={className}>
      {error && (
        <Alert
          variant="danger"
          title={ar.booking.checkoutErrorTitle}
          className="mb-3"
        >
          {error}
        </Alert>
      )}
      <p className="small text-secondary mb-2">
        {ar.booking.checkoutWindowHint}
      </p>
      <Button
        type="button"
        loading={starting}
        onClick={() => void handleStart()}
      >
        {starting
          ? ar.booking.checkoutStarting
          : isRetry
            ? ar.booking.checkoutRetryAction
            : ar.booking.checkoutAction}
      </Button>
    </div>
  );
}
