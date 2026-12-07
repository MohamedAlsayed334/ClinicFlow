import { useCallback, useState, type FormEvent } from "react";
import {
  correctPayment,
  listAppointmentPayments,
  retryPaymentRefund,
} from "../api/adminApi";
import { ApiError } from "../api/client";
import type { AdminAppointmentDto, PaymentRecord } from "../api/types";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorState } from "../components/ErrorState";
import { FormField } from "../components/FormField";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import { formatCairoSlotSummary } from "../utils/dateTime";

interface PaymentCorrectionFormProps {
  payment: PaymentRecord;
  onUpdated: (payment: PaymentRecord) => void;
}

function PaymentCorrectionForm({
  payment,
  onUpdated,
}: PaymentCorrectionFormProps) {
  const [amount, setAmount] = useState(String(payment.amount));
  const [reason, setReason] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedAmount = Number(amount);
    if (
      amount.trim() === "" ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setAmountError(ar.admin.appointments.invalidAmount);
      return;
    }

    setAmountError(null);
    setFormError(null);
    setSubmitting(true);
    try {
      const updated = await correctPayment(payment.id, {
        amount: parsedAmount,
        reason: reason.trim() || undefined,
      });
      onUpdated(updated);
      setReason("");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields?.amount) {
          setAmountError(err.fields.amount);
        }
        setFormError(err.message);
      } else {
        setFormError(ar.common.unexpectedError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      noValidate
      className="mt-3 pt-3 border-top"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <h4 className="h6 fw-bold mb-2">
        {ar.admin.appointments.correctionTitle}
      </h4>

      {formError && (
        <Alert
          variant="danger"
          title={ar.admin.appointments.correctionErrorTitle}
          className="mb-3"
        >
          {formError}
        </Alert>
      )}

      <div className="row g-2 align-items-end">
        <div className="col-12 col-md-4">
          <FormField
            id={`payment-amount-${payment.id}`}
            label={ar.admin.appointments.newAmountLabel}
            error={amountError ?? undefined}
          >
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                type="number"
                inputMode="decimal"
                min={1}
                className={`form-control cf-form-control ${
                  invalid ? "is-invalid" : ""
                }`.trim()}
                value={amount}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(event) => setAmount(event.target.value)}
              />
            )}
          </FormField>
        </div>

        <div className="col-12 col-md-5">
          <FormField
            id={`payment-reason-${payment.id}`}
            label={ar.admin.appointments.reasonLabel}
          >
            {({ id, describedBy }) => (
              <input
                id={id}
                type="text"
                className="form-control cf-form-control"
                value={reason}
                aria-describedby={describedBy}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
          </FormField>
        </div>

        <div className="col-12 col-md-3">
          <Button
            type="submit"
            variant="outline"
            className="w-100"
            loading={submitting}
          >
            {submitting
              ? ar.admin.appointments.correctionSubmitting
              : ar.admin.appointments.correctionSubmit}
          </Button>
        </div>
      </div>
    </form>
  );
}

interface AdminPaymentsPanelProps {
  appointment: AdminAppointmentDto;
  onClose: () => void;
}

export function AdminPaymentsPanel({
  appointment,
  onClose,
}: AdminPaymentsPanelProps) {
  const load = useCallback(
    () => listAppointmentPayments(appointment.id),
    [appointment.id],
  );
  const { data, loading, error, retry } = useAsyncQuery(
    `admin-payments:${appointment.id}`,
    load,
  );
  const [updates, setUpdates] = useState<Record<string, PaymentRecord>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const payments = (data ?? []).map(
    (payment) => updates[payment.id] ?? payment,
  );

  const handleUpdated = (payment: PaymentRecord, message: string) => {
    setUpdates((previous) => ({ ...previous, [payment.id]: payment }));
    setSuccessMessage(message);
  };

  const handleRetryRefund = async (payment: PaymentRecord) => {
    setRetryingId(payment.id);
    setActionError(null);
    try {
      const updated = await retryPaymentRefund(payment.id);
      handleUpdated(updated, ar.admin.appointments.retryRefundSuccess);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <Card className="mt-4">
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
        <div>
          <h2 className="h5 fw-bold mb-1">
            {ar.admin.appointments.paymentsTitle}
          </h2>
          <div className="small text-secondary">
            {`${ar.booking.codeLabel}: `}
            <span className="cf-ltr-inline fw-semibold">
              {appointment.code}
            </span>
            {` — ${appointment.patientName}`}
          </div>
        </div>
        <Button type="button" variant="outline" onClick={onClose}>
          {ar.admin.appointments.closePanel}
        </Button>
      </div>

      {successMessage && (
        <Alert variant="success" className="mb-3">
          {successMessage}
        </Alert>
      )}

      {actionError && (
        <Alert variant="danger" className="mb-3">
          {actionError}
        </Alert>
      )}

      {loading && <Spinner label={ar.admin.appointments.paymentsLoading} />}

      {!loading && error && (
        <ErrorState
          title={ar.admin.appointments.paymentsError}
          message={error.message}
          onRetry={retry}
        />
      )}

      {!loading && !error && payments.length === 0 && (
        <p className="text-secondary mb-0">
          {ar.admin.appointments.noPayments}
        </p>
      )}

      {!loading && !error && payments.length > 0 && (
        <ul className="list-unstyled d-flex flex-column gap-3 mb-0">
          {payments.map((payment) => (
            <li key={payment.id} className="cf-muted-box p-3">
              <div className="d-flex flex-wrap align-items-start justify-content-between gap-2">
                <div>
                  <div className="fw-bold cf-ltr-inline fs-5">
                    {`${payment.amount} ${ar.common.currency}`}
                  </div>
                  <div className="small text-secondary">
                    {`${formatCairoSlotSummary(payment.createdAt)} — ${ar.booking.paymentMethodLabels[payment.method]}`}
                  </div>
                </div>
                <span
                  className={`cf-badge ${
                    payment.status === "paid"
                      ? "cf-badge-success"
                      : payment.status === "failed"
                        ? "cf-badge-danger"
                        : "cf-badge-warning"
                  }`}
                >
                  {ar.booking.paymentStatusLabels[payment.status]}
                </span>
              </div>

              {payment.previousAmount !== null && (
                <div className="small text-secondary mt-2">
                  {`${ar.admin.appointments.paymentAmountLabel}: ${payment.previousAmount} ${ar.common.currency}`}
                </div>
              )}

              {payment.method === "online" &&
                payment.status === "refund_pending" && (
                  <div className="mt-2">
                    <Button
                      type="button"
                      variant="outline"
                      loading={retryingId === payment.id}
                      onClick={() => void handleRetryRefund(payment)}
                    >
                      {ar.admin.appointments.retryRefundButton}
                    </Button>
                  </div>
                )}

              <PaymentCorrectionForm
                key={`${payment.id}-${payment.amount}`}
                payment={payment}
                onUpdated={(updated) =>
                  handleUpdated(
                    updated,
                    ar.admin.appointments.correctionSuccess,
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
