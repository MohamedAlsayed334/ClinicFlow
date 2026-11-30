import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { createAppointment } from "../api/appointmentsApi";
import { ApiError } from "../api/client";
import type { DoctorDetail, PaymentMethod } from "../api/types";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Card } from "./Card";
import { FormField } from "./FormField";
import { PhoneField } from "./PhoneField";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { saveRecentBooking } from "../utils/bookingStorage";
import { formatCairoSlotSummary } from "../utils/dateTime";
import {
  isValidName,
  isValidPhone,
  normalizeName,
  normalizePhone,
} from "../utils/validation";

interface BookingFormSectionProps {
  doctor: DoctorDetail;
  selectedSlot: string | null;
  onSlotTaken: () => void;
}

interface BookingFormErrors {
  patientName?: string;
  patientPhone?: string;
  startsAt?: string;
}

export function BookingFormSection({
  doctor,
  selectedSlot,
  onSlotTaken,
}: BookingFormSectionProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [patientNameOverride, setPatientNameOverride] = useState<string | null>(
    null,
  );
  const patientName =
    patientNameOverride ?? (user?.role === "patient" ? user.name : "");
  const [patientPhone, setPatientPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [fieldErrors, setFieldErrors] = useState<BookingFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [slotTakenMessage, setSlotTakenMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): BookingFormErrors => {
    const errors: BookingFormErrors = {};
    if (!selectedSlot) {
      errors.startsAt = ar.doctorDetail.slotRequiredError;
    }
    if (!isValidName(patientName)) {
      errors.patientName = ar.auth.invalidName;
    }
    if (!isValidPhone(patientPhone)) {
      errors.patientPhone = ar.auth.invalidPhone;
    }
    return errors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0 || !selectedSlot) {
      setFieldErrors(errors);
      setFormError(null);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setSlotTakenMessage(null);

    try {
      const response = await createAppointment({
        doctorId: doctor.id,
        startsAt: selectedSlot,
        patientName: normalizeName(patientName),
        patientPhone: normalizePhone(patientPhone),
        paymentMethod,
      });
      saveRecentBooking(response.appointment);
      navigate(`/booking/${response.appointment.code}`, {
        state: { appointment: response.appointment },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "SLOT_TAKEN" || err.status === 409) {
          setSlotTakenMessage(ar.doctorDetail.slotTakenAlert);
          onSlotTaken();
          return;
        }
        if (err.code === "FORBIDDEN" || err.status === 403) {
          setFormError(ar.doctorDetail.staffCannotBookAlert);
          return;
        }
        if (err.fields) {
          setFieldErrors({
            patientName: err.fields.patientName,
            patientPhone: err.fields.patientPhone,
            startsAt: err.fields.startsAt,
          });
        }
        setFormError(err.message);
      } else {
        setFormError(ar.common.unexpectedError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const paymentMethodLabel =
    paymentMethod === "cash"
      ? ar.doctorDetail.paymentCashLabel
      : ar.doctorDetail.paymentOnlineLabel;

  return (
    <form
      noValidate
      className="d-flex flex-column gap-4 mt-4"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <Card>
        <h2 className="h5 fw-bold mb-1">{ar.doctorDetail.patientFormTitle}</h2>
        <p className="text-secondary small mb-3">
          {ar.doctorDetail.patientFormSubtitle}
        </p>

        <div className="row g-3">
          <div className="col-12 col-md-6">
            <FormField
              id="booking-patient-name"
              label={ar.doctorDetail.patientNameLabel}
              error={fieldErrors.patientName}
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="text"
                  className={`form-control cf-form-control ${
                    invalid ? "is-invalid" : ""
                  }`.trim()}
                  value={patientName}
                  placeholder={ar.doctorDetail.patientNamePlaceholder}
                  autoComplete="name"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  onChange={(event) =>
                    setPatientNameOverride(event.target.value)
                  }
                />
              )}
            </FormField>
          </div>

          <div className="col-12 col-md-6">
            <PhoneField
              id="booking-patient-phone"
              label={ar.doctorDetail.patientPhoneLabel}
              value={patientPhone}
              placeholder={ar.doctorDetail.patientPhonePlaceholder}
              hint={ar.doctorDetail.patientPhoneHint}
              error={fieldErrors.patientPhone}
              autoComplete="tel"
              onChange={setPatientPhone}
            />
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="h5 fw-bold mb-3">
          {ar.doctorDetail.paymentMethodTitle}
        </h2>
        <div className="row g-3">
          <div className="col-12 col-md-6">
            <label
              htmlFor="payment-method-cash"
              className={`cf-payment-option h-100 ${
                paymentMethod === "cash" ? "cf-payment-option-active" : ""
              }`.trim()}
            >
              <input
                id="payment-method-cash"
                type="radio"
                name="paymentMethod"
                value="cash"
                className="form-check-input mt-1 flex-shrink-0"
                checked={paymentMethod === "cash"}
                onChange={() => setPaymentMethod("cash")}
              />
              <div>
                <div className="fw-bold">
                  {ar.doctorDetail.paymentCashLabel}
                </div>
                <div className="small text-secondary mt-1">
                  {ar.doctorDetail.paymentCashDescription}
                </div>
              </div>
            </label>
          </div>

          <div className="col-12 col-md-6">
            <label
              htmlFor="payment-method-online"
              className={`cf-payment-option h-100 ${
                paymentMethod === "online" ? "cf-payment-option-active" : ""
              }`.trim()}
            >
              <input
                id="payment-method-online"
                type="radio"
                name="paymentMethod"
                value="online"
                className="form-check-input mt-1 flex-shrink-0"
                checked={paymentMethod === "online"}
                onChange={() => setPaymentMethod("online")}
              />
              <div>
                <div className="fw-bold">
                  {ar.doctorDetail.paymentOnlineLabel}
                </div>
                <div className="small text-secondary mt-1">
                  {ar.doctorDetail.paymentOnlineDescription}
                </div>
              </div>
            </label>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="h5 fw-bold mb-3">
          {ar.doctorDetail.bookingSummaryTitle}
        </h2>

        {slotTakenMessage && (
          <Alert variant="danger" className="mb-3">
            {slotTakenMessage}
          </Alert>
        )}

        {formError && (
          <Alert
            variant="danger"
            title={ar.doctorDetail.bookingErrorTitle}
            className="mb-3"
          >
            {formError}
          </Alert>
        )}

        {fieldErrors.startsAt && (
          <Alert variant="warning" className="mb-3">
            {fieldErrors.startsAt}
          </Alert>
        )}

        {selectedSlot ? (
          <Alert variant="success" className="mb-3">
            <div className="fw-bold mb-1">
              {formatCairoSlotSummary(selectedSlot)}
            </div>
            <div className="small">{ar.doctorDetail.selectedSlotReady}</div>
          </Alert>
        ) : (
          <Alert variant="info" className="mb-3">
            {ar.doctorDetail.selectedSlotHint}
          </Alert>
        )}

        <div className="border rounded-3 p-3 mb-4 bg-light">
          <div className="d-flex justify-content-between gap-2 py-1">
            <span className="text-secondary">
              {ar.doctorDetail.summaryDoctorLabel}
            </span>
            <strong className="text-end">{doctor.nameAr}</strong>
          </div>
          <div className="d-flex justify-content-between gap-2 py-1">
            <span className="text-secondary">
              {ar.doctorDetail.summaryClinicLabel}
            </span>
            <strong className="text-end">{doctor.clinicName}</strong>
          </div>
          <div className="d-flex justify-content-between gap-2 py-1">
            <span className="text-secondary">
              {ar.doctorDetail.summaryDateTimeLabel}
            </span>
            <strong className="text-end">
              {selectedSlot
                ? formatCairoSlotSummary(selectedSlot)
                : ar.doctorDetail.summaryNoSlotChosen}
            </strong>
          </div>
          <div className="d-flex justify-content-between gap-2 py-1">
            <span className="text-secondary">
              {ar.doctorDetail.summaryPaymentLabel}
            </span>
            <strong className="text-end">{paymentMethodLabel}</strong>
          </div>
          <div className="d-flex justify-content-between gap-2 pt-2 mt-2 border-top">
            <span className="text-secondary">
              {ar.doctors.consultationFeeLabel}
            </span>
            <strong className="cf-ltr-inline fs-5 text-primary">
              {`${doctor.consultationFee} ${ar.common.currency}`}
            </strong>
          </div>
        </div>

        <Button
          type="submit"
          className="w-100"
          disabled={!selectedSlot}
          loading={submitting}
        >
          {submitting
            ? ar.doctorDetail.confirmBookingSubmitting
            : ar.doctorDetail.confirmBookingButton}
        </Button>
      </Card>
    </form>
  );
}
