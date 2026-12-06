import { useState, type FormEvent } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  cancelGuestAppointment,
  lookupAppointment,
} from "../api/appointmentsApi";
import { ApiError } from "../api/client";
import type { AppointmentDto } from "../api/types";
import { Alert } from "../components/Alert";
import { AppointmentDetailsCard } from "../components/AppointmentDetailsCard";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { Layout } from "../components/Layout";
import { PhoneField } from "../components/PhoneField";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { normalizeBookingCode } from "../utils/appointmentFormat";
import { isValidPhone, normalizePhone } from "../utils/validation";

interface BookingLocationState {
  appointment?: AppointmentDto;
}

function BookingConfirmationContent({
  normalizedCode,
}: {
  normalizedCode: string;
}) {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const checkoutStatus = searchParams.get("checkout");
  const { user } = useAuth();
  const stateAppointment = (location.state as BookingLocationState | null)
    ?.appointment;

  const [appointment, setAppointment] = useState<AppointmentDto | null>(() => {
    if (stateAppointment && stateAppointment.code === normalizedCode) {
      return stateAppointment;
    }
    return null;
  });

  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState<ApiError | null>(null);

  const handleLookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValidPhone(phone)) {
      setPhoneError(ar.auth.invalidPhone);
      return;
    }

    setLoading(true);
    setPhoneError(undefined);
    setLookupError(null);

    try {
      const found = await lookupAppointment({
        code: normalizedCode,
        phone: normalizePhone(phone),
      });
      setAppointment(found);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields?.phone) {
          setPhoneError(err.fields.phone);
        }
        setLookupError(err);
      } else {
        setLookupError(
          new ApiError(500, "UNKNOWN_ERROR", ar.common.unexpectedError),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (bookingCode: string, bookingPhone: string) => {
    const updated = await cancelGuestAppointment({
      code: bookingCode,
      phone: bookingPhone,
    });
    setAppointment(updated);
  };

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-12 col-lg-8">
              <div className="mb-4">
                {appointment?.status === "confirmed" && (
                  <span className="cf-badge cf-badge-success mb-2">
                    {ar.booking.confirmedBadge}
                  </span>
                )}
                <h1 className="h2 fw-bold mb-1">{ar.booking.confirmedTitle}</h1>
                {!appointment && normalizedCode && (
                  <p className="text-secondary mb-0">
                    {`${ar.booking.codeLabel}: `}
                    <strong className="cf-ltr-inline">{normalizedCode}</strong>
                  </p>
                )}
              </div>

              {checkoutStatus === "success" && (
                <Alert
                  variant="success"
                  title={ar.booking.checkoutSuccessTitle}
                  className="mb-4"
                >
                  {ar.booking.checkoutSuccessBody}
                </Alert>
              )}

              {checkoutStatus === "cancel" && (
                <Alert
                  variant="warning"
                  title={ar.booking.checkoutCancelTitle}
                  className="mb-4"
                >
                  {ar.booking.checkoutCancelBody}
                </Alert>
              )}

              {appointment ? (
                <>
                  <AppointmentDetailsCard
                    appointment={appointment}
                    showKeepCodeReminder
                    onCancelAppointment={handleCancel}
                  />

                  <div className="d-flex flex-wrap gap-2 mt-4">
                    <Link to="/doctors" className="btn cf-btn-primary">
                      {ar.booking.browseMoreDoctors}
                    </Link>
                    {user?.role === "patient" ? (
                      <Link
                        to="/my-appointments"
                        className="btn cf-btn-outline"
                      >
                        {ar.booking.goToMyAppointments}
                      </Link>
                    ) : (
                      <Link to="/lookup" className="btn cf-btn-outline">
                        {ar.booking.goToLookup}
                      </Link>
                    )}
                  </div>
                </>
              ) : (
                <Card>
                  <h2 className="h5 fw-bold mb-1">
                    {ar.booking.verifyPhoneTitle}
                  </h2>
                  <p className="text-secondary small mb-3">
                    {ar.booking.verifyPhoneSubtitle}
                  </p>

                  {loading ? (
                    <Spinner label={ar.lookup.loadingLabel} />
                  ) : (
                    <>
                      {lookupError &&
                        (lookupError.status === 404 ? (
                          <EmptyState
                            title={ar.lookup.notFoundTitle}
                            description={ar.lookup.notFoundBody}
                          />
                        ) : (
                          <ErrorState
                            title={ar.lookup.errorTitle}
                            message={lookupError.message}
                          />
                        ))}

                      <form
                        noValidate
                        className={lookupError ? "mt-3" : ""}
                        onSubmit={(event) => void handleLookup(event)}
                      >
                        <PhoneField
                          id="booking-verify-phone"
                          label={ar.doctorDetail.patientPhoneLabel}
                          value={phone}
                          placeholder={ar.doctorDetail.patientPhonePlaceholder}
                          hint={ar.doctorDetail.patientPhoneHint}
                          error={phoneError}
                          onChange={setPhone}
                        />

                        <Button type="submit" loading={loading}>
                          {ar.booking.verifyPhoneSubmit}
                        </Button>
                      </form>
                    </>
                  )}
                </Card>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}

export default function BookingConfirmationPage() {
  const { code = "" } = useParams<{ code: string }>();
  const normalizedCode = normalizeBookingCode(code);

  return (
    <BookingConfirmationContent
      key={normalizedCode}
      normalizedCode={normalizedCode}
    />
  );
}
