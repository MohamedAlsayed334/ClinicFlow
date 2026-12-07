import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchAdminAppointments,
  fetchAllAdminDoctors,
  isApiError,
  isUnauthorizedError,
} from "../api";
import type { AdminAppointment } from "../api/types";
import { StatCard } from "../components/admin";
import {
  ActiveDoctorIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  DoctorsIcon,
  PlusIcon,
  XCircleIcon,
} from "../components/admin/AdminIcons";
import { Button, Card, Spinner, StatusPill } from "../components/ui";
import { ar } from "../content/ar";
import { useAuth } from "../hooks/useAuth";
import {
  formatCairoDate,
  formatCairoDateTime,
  getCairoTodayIsoDate,
} from "../utils/dateTime";

const NEXT_APPOINTMENTS_LIMIT = 5;
const NEXT_APPOINTMENTS_PAGE_SIZE = 20;

interface DoctorStats {
  total: number;
  active: number;
}

interface CardQueryState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  canRetry: boolean;
  retry: () => void;
}

function useDashboardCard<T>(loader: () => Promise<T>): CardQueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setCanRetry(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function run() {
      try {
        const result = await loader();
        if (active) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(isApiError(err) ? err.message : ar.errors.generic);
          setCanRetry(!isUnauthorizedError(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void run();
    return () => {
      active = false;
    };
  }, [loader, reloadKey]);

  return { data, loading, error, canRetry, retry };
}

async function loadDoctorStats(): Promise<DoctorStats> {
  const doctors = await fetchAllAdminDoctors();
  const activeCount = doctors.filter((doctor) => doctor.isActive).length;
  return {
    total: doctors.length,
    active: activeCount,
  };
}

async function loadTodayConfirmedTotal(): Promise<number> {
  const response = await fetchAdminAppointments({
    status: "confirmed",
    date: getCairoTodayIsoDate(),
    page: 1,
    pageSize: 1,
  });
  return response.total;
}

async function loadAllConfirmedTotal(): Promise<number> {
  const response = await fetchAdminAppointments({
    status: "confirmed",
    page: 1,
    pageSize: 1,
  });
  return response.total;
}

async function loadCancelledTotal(): Promise<number> {
  const response = await fetchAdminAppointments({
    status: "cancelled",
    page: 1,
    pageSize: 1,
  });
  return response.total;
}

async function loadNextAppointments(): Promise<AdminAppointment[]> {
  const nowMs = Date.now();
  let page = 1;
  const upcoming: AdminAppointment[] = [];

  while (true) {
    const response = await fetchAdminAppointments({
      status: "confirmed",
      page,
      pageSize: NEXT_APPOINTMENTS_PAGE_SIZE,
    });

    let reachedPast = false;
    for (const item of response.items) {
      const startsAtMs = Date.parse(item.startsAt);
      if (!Number.isNaN(startsAtMs) && startsAtMs >= nowMs) {
        upcoming.push(item);
      } else {
        reachedPast = true;
      }
    }

    const effectivePageSize =
      response.pageSize > 0 ? response.pageSize : NEXT_APPOINTMENTS_PAGE_SIZE;
    const fetchedCount = (page - 1) * effectivePageSize + response.items.length;

    if (
      reachedPast ||
      response.items.length === 0 ||
      response.items.length < effectivePageSize ||
      fetchedCount >= response.total
    ) {
      break;
    }

    page += 1;
  }

  return upcoming
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, NEXT_APPOINTMENTS_LIMIT);
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const doctorStats = useDashboardCard(loadDoctorStats);
  const todayConfirmed = useDashboardCard(loadTodayConfirmedTotal);
  const allConfirmed = useDashboardCard(loadAllConfirmedTotal);
  const cancelledAppointments = useDashboardCard(loadCancelledTotal);
  const nextAppointments = useDashboardCard(loadNextAppointments);

  const greetingTitle = user?.name
    ? `${ar.admin.dashboard.greetingPrefix} ${user.name}`
    : ar.admin.dashboard.defaultGreeting;
  const todayLabel = formatCairoDate(new Date().toISOString());

  return (
    <div className="d-flex flex-column gap-4">
      <Card padding="lg" className="cf-admin-greeting-card">
        <div className="d-flex flex-column flex-md-row align-items-stretch align-items-md-center justify-content-between gap-3">
          <div className="min-w-0">
            {todayLabel ? (
              <p className="cf-eyebrow mb-1">{todayLabel}</p>
            ) : null}
            <h1 className="h3 fw-bold mb-1">{greetingTitle}</h1>
            <p className="text-body-secondary mb-0">
              {ar.admin.dashboard.subtitle}
            </p>
          </div>

          <div className="cf-admin-page-actions">
            <Link to="/admin/doctors/new" className="cf-btn cf-btn--primary">
              <PlusIcon />
              <span>{ar.admin.dashboard.addDoctorAction}</span>
            </Link>
            <Link to="/admin/appointments" className="cf-btn cf-btn--outline">
              <CalendarIcon size={18} />
              <span>{ar.admin.dashboard.viewAppointmentsAction}</span>
            </Link>
          </div>
        </div>
      </Card>

      <section aria-label={ar.admin.dashboard.statsSectionLabel}>
        <div className="row g-3 mb-3">
          <div className="col-12 col-sm-6">
            <StatCard
              title={ar.admin.dashboard.totalDoctorsLabel}
              icon={<DoctorsIcon />}
              tone="primary"
              value={doctorStats.data?.total ?? null}
              unitLabel={ar.admin.dashboard.totalDoctorsUnit}
              emptyLabel={ar.admin.dashboard.totalDoctorsEmpty}
              loading={doctorStats.loading}
              error={doctorStats.error}
              canRetry={doctorStats.canRetry}
              onRetry={doctorStats.retry}
            />
          </div>

          <div className="col-12 col-sm-6">
            <StatCard
              title={ar.admin.dashboard.activeDoctorsLabel}
              icon={<ActiveDoctorIcon />}
              tone="success"
              value={doctorStats.data?.active ?? null}
              unitLabel={ar.admin.dashboard.activeDoctorsUnit}
              emptyLabel={ar.admin.dashboard.activeDoctorsEmpty}
              loading={doctorStats.loading}
              error={doctorStats.error}
              canRetry={doctorStats.canRetry}
              onRetry={doctorStats.retry}
            />
          </div>
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-4">
            <StatCard
              title={ar.admin.dashboard.todayConfirmedLabel}
              icon={<ClockIcon />}
              tone="info"
              value={todayConfirmed.data}
              unitLabel={ar.admin.dashboard.todayConfirmedUnit}
              emptyLabel={ar.admin.dashboard.todayConfirmedEmpty}
              loading={todayConfirmed.loading}
              error={todayConfirmed.error}
              canRetry={todayConfirmed.canRetry}
              onRetry={todayConfirmed.retry}
            />
          </div>

          <div className="col-12 col-md-4">
            <StatCard
              title={ar.admin.dashboard.allConfirmedLabel}
              icon={<CheckCircleIcon />}
              tone="success"
              value={allConfirmed.data}
              unitLabel={ar.admin.dashboard.allConfirmedUnit}
              emptyLabel={ar.admin.dashboard.allConfirmedEmpty}
              loading={allConfirmed.loading}
              error={allConfirmed.error}
              canRetry={allConfirmed.canRetry}
              onRetry={allConfirmed.retry}
            />
          </div>

          <div className="col-12 col-md-4">
            <StatCard
              title={ar.admin.dashboard.cancelledLabel}
              icon={<XCircleIcon />}
              tone="danger"
              value={cancelledAppointments.data}
              unitLabel={ar.admin.dashboard.cancelledUnit}
              emptyLabel={ar.admin.dashboard.cancelledEmpty}
              loading={cancelledAppointments.loading}
              error={cancelledAppointments.error}
              canRetry={cancelledAppointments.canRetry}
              onRetry={cancelledAppointments.retry}
            />
          </div>
        </div>
      </section>

      <Card padding="lg">
        <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-2 mb-3">
          <div>
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.dashboard.nextAppointmentsTitle}
            </h2>
            <p className="text-body-secondary small mb-0">
              {ar.admin.dashboard.nextAppointmentsSubtitle}
            </p>
          </div>
          <Link
            to="/admin/appointments"
            className="cf-btn cf-btn--secondary cf-btn--sm"
          >
            {ar.admin.dashboard.viewAllAppointments}
          </Link>
        </div>

        {nextAppointments.loading ? (
          <div className="py-4 text-center">
            <Spinner />
          </div>
        ) : nextAppointments.error ? (
          <div className="cf-state-box" role="alert">
            <div
              className="cf-state-icon cf-state-icon--danger"
              aria-hidden="true"
            >
              <XCircleIcon size={28} />
            </div>
            <h3 className="h6 fw-bold mb-0">
              {ar.admin.dashboard.nextAppointmentsErrorTitle}
            </h3>
            <p className="text-body-secondary small mb-0">
              {nextAppointments.error}
            </p>
            {nextAppointments.canRetry ? (
              <div className="mt-1">
                <Button variant="primary" onClick={nextAppointments.retry}>
                  {ar.common.retry}
                </Button>
              </div>
            ) : null}
          </div>
        ) : !nextAppointments.data || nextAppointments.data.length === 0 ? (
          <div className="cf-state-box">
            <div className="cf-state-icon" aria-hidden="true">
              <CalendarIcon size={28} />
            </div>
            <h3 className="h6 fw-bold mb-0">
              {ar.admin.dashboard.nextAppointmentsEmptyTitle}
            </h3>
            <p className="text-body-secondary small mb-0">
              {ar.admin.dashboard.nextAppointmentsEmptyDescription}
            </p>
          </div>
        ) : (
          <ul className="cf-next-appt-list list-unstyled mb-0">
            {nextAppointments.data.map((appointment) => (
              <li key={appointment.code} className="cf-next-appt-item">
                <div className="min-w-0">
                  <div className="fw-bold mb-1">{appointment.patientName}</div>
                  <div className="small text-body-secondary mb-1">
                    {appointment.doctor.nameAr}
                    {appointment.doctor.titleAr
                      ? ` · ${appointment.doctor.titleAr}`
                      : ""}
                  </div>
                  <div className="small fw-semibold text-primary">
                    {formatCairoDateTime(appointment.startsAt)}
                  </div>
                </div>

                <div className="cf-next-appt-meta">
                  <span className="cf-code-chip cf-ltr-inline">
                    {appointment.code}
                  </span>
                  <StatusPill
                    label={ar.admin.appointments.confirmedStatus}
                    tone="success"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
