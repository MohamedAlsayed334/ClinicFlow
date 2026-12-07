import { Link } from "react-router-dom";
import { listDoctorAppointments } from "../api/doctorApi";
import type { QueueAppointmentDto } from "../api/types";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { CalendarIcon } from "../components/Icons";
import { Layout } from "../components/Layout";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import {
  formatAppointmentStatus,
  formatCheckInBadgeLabel,
  formatPaymentBadgeLabel,
  getCheckInBadgeClass,
  getPaymentBadgeClass,
  getStatusBadgeClass,
} from "../utils/appointmentFormat";
import { formatCairoSlotSummary } from "../utils/dateTime";

function buildPatientFileLink(appointment: QueueAppointmentDto): string {
  return `/doctor/patients/${encodeURIComponent(
    appointment.patientPhone,
  )}?code=${encodeURIComponent(appointment.code)}`;
}

function QueueAppointmentCard({
  appointment,
}: {
  appointment: QueueAppointmentDto;
}) {
  return (
    <Card>
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
        <div>
          <div className="fw-bold d-flex align-items-center gap-2">
            <CalendarIcon className="text-primary flex-shrink-0" />
            <span>{formatCairoSlotSummary(appointment.startsAt)}</span>
          </div>
          <div className="small text-secondary mt-1">
            {`${ar.booking.codeLabel}: `}
            <span className="cf-ltr-inline fw-semibold">
              {appointment.code}
            </span>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <span
            className={`cf-badge ${getStatusBadgeClass(appointment.status)}`}
          >
            {`${ar.booking.appointmentStatusLabel}: ${formatAppointmentStatus(
              appointment.status,
            )}`}
          </span>
          <span
            className={`cf-badge ${getPaymentBadgeClass(
              appointment.paymentStatus,
            )}`}
          >
            {`${ar.booking.paymentBadgeLabel}: ${formatPaymentBadgeLabel(
              appointment.paymentMethod,
              appointment.paymentStatus,
            )}`}
          </span>
          <span
            className={`cf-badge ${getCheckInBadgeClass(
              appointment.checkedInAt,
            )}`}
          >
            {`${ar.booking.checkInBadgeLabel}: ${formatCheckInBadgeLabel(
              appointment.checkedInAt,
            )}`}
          </span>
        </div>
      </div>

      <h3 className="h5 fw-bold mb-1">{appointment.patientName}</h3>
      <p className="text-secondary small mb-3">
        {`${ar.booking.patientPhoneLabel}: `}
        <span className="cf-ltr-inline fw-semibold">
          {appointment.patientPhone}
        </span>
      </p>

      <Link
        to={buildPatientFileLink(appointment)}
        className="btn cf-btn-primary"
      >
        {ar.doctorWorkspace.openPatientFile}
      </Link>
    </Card>
  );
}

export default function DoctorAppointmentsPage() {
  const { data, loading, error, retry } = useAsyncQuery(
    "doctor-appointments",
    listDoctorAppointments,
  );

  const today = data?.today ?? [];
  const upcoming = data?.upcoming ?? [];
  const isEmpty = data !== null && today.length === 0 && upcoming.length === 0;

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-4">
            <div>
              <h1 className="h2 fw-bold mb-1">
                {ar.doctorWorkspace.pageTitle}
              </h1>
              <p className="text-secondary mb-0">
                {ar.doctorWorkspace.pageSubtitle}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={retry}
            >
              {ar.doctorWorkspace.refreshButton}
            </Button>
          </div>

          {loading && <Spinner label={ar.doctorWorkspace.loadingLabel} />}

          {!loading && error && (
            <ErrorState
              title={ar.doctorWorkspace.errorTitle}
              message={error.message}
              onRetry={retry}
            />
          )}

          {!loading && data && isEmpty && (
            <EmptyState
              title={ar.doctorWorkspace.emptyTitle}
              description={ar.doctorWorkspace.emptyBody}
            />
          )}

          {!loading && data && !isEmpty && (
            <div className="d-flex flex-column gap-5">
              <section aria-labelledby="doctor-today-title">
                <h2 id="doctor-today-title" className="h4 fw-bold mb-3">
                  {ar.doctorWorkspace.todayTitle}
                </h2>
                {today.length === 0 ? (
                  <p className="text-secondary mb-0">
                    {ar.doctorWorkspace.noTodayItems}
                  </p>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {today.map((appointment) => (
                      <QueueAppointmentCard
                        key={appointment.id}
                        appointment={appointment}
                      />
                    ))}
                  </div>
                )}
              </section>

              <section aria-labelledby="doctor-upcoming-title">
                <h2 id="doctor-upcoming-title" className="h4 fw-bold mb-3">
                  {ar.doctorWorkspace.upcomingTitle}
                </h2>
                {upcoming.length === 0 ? (
                  <p className="text-secondary mb-0">
                    {ar.doctorWorkspace.noUpcomingItems}
                  </p>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {upcoming.map((appointment) => (
                      <QueueAppointmentCard
                        key={appointment.id}
                        appointment={appointment}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
