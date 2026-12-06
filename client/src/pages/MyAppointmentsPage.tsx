import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listMyAppointments } from "../api/appointmentsApi";
import type { AppointmentDto } from "../api/types";
import { AppointmentListCard } from "../components/AppointmentListCard";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { Layout } from "../components/Layout";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import {
  sortPastAppointments,
  sortUpcomingAppointments,
} from "../utils/appointmentFormat";

export default function MyAppointmentsPage() {
  const { data, loading, error, retry } = useAsyncQuery(
    "my-appointments",
    listMyAppointments,
  );
  const [cancelledUpdates, setCancelledUpdates] = useState<
    Record<string, AppointmentDto>
  >({});

  const view = useMemo(() => {
    if (!data) {
      return null;
    }
    const updatedCodes = Object.keys(cancelledUpdates);
    return {
      upcoming: data.upcoming.filter(
        (appointment) => !updatedCodes.includes(appointment.code),
      ),
      past: [
        ...Object.values(cancelledUpdates),
        ...data.past.filter(
          (appointment) => !updatedCodes.includes(appointment.code),
        ),
      ],
    };
  }, [data, cancelledUpdates]);

  const handleCancelled = (updated: AppointmentDto) => {
    setCancelledUpdates((previous) => ({
      ...previous,
      [updated.code]: updated,
    }));
  };

  const upcoming = sortUpcomingAppointments(view?.upcoming ?? []);
  const past = sortPastAppointments(view?.past ?? []);
  const isEmpty = upcoming.length === 0 && past.length === 0;

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-4">
            <div>
              <h1 className="h2 fw-bold mb-1">{ar.myAppointments.pageTitle}</h1>
              <p className="text-secondary mb-0">
                {ar.myAppointments.pageSubtitle}
              </p>
            </div>
            <Link to="/my-records" className="btn cf-btn-outline">
              {ar.myAppointments.viewRecordsLink}
            </Link>
          </div>

          {loading && !view && (
            <Spinner label={ar.myAppointments.loadingLabel} />
          )}

          {error && !view && (
            <ErrorState
              title={ar.myAppointments.errorTitle}
              message={error.message}
              onRetry={retry}
            />
          )}

          {view && isEmpty && (
            <EmptyState
              title={ar.myAppointments.emptyTitle}
              description={ar.myAppointments.emptyBody}
              action={
                <Link to="/doctors" className="btn cf-btn-primary">
                  {ar.myAppointments.emptyAction}
                </Link>
              }
            />
          )}

          {view && !isEmpty && (
            <div className="d-flex flex-column gap-5">
              {upcoming.length > 0 && (
                <section aria-labelledby="upcoming-appointments-title">
                  <h2
                    id="upcoming-appointments-title"
                    className="h4 fw-bold mb-3"
                  >
                    {ar.myAppointments.upcomingTitle}
                  </h2>
                  <div className="d-flex flex-column gap-3">
                    {upcoming.map((appointment) => (
                      <AppointmentListCard
                        key={appointment.id}
                        appointment={appointment}
                        onCancelled={handleCancelled}
                      />
                    ))}
                  </div>
                </section>
              )}

              {past.length > 0 && (
                <section aria-labelledby="past-appointments-title">
                  <h2 id="past-appointments-title" className="h4 fw-bold mb-3">
                    {ar.myAppointments.pastTitle}
                  </h2>
                  <div className="d-flex flex-column gap-3">
                    {past.map((appointment) => (
                      <AppointmentListCard
                        key={appointment.id}
                        appointment={appointment}
                        onCancelled={handleCancelled}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
