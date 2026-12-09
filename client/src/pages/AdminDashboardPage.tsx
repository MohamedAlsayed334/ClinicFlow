import { Link } from "react-router-dom";
import {
  getAdminMetrics,
  listAdminAppointments,
  listAdminDoctors,
} from "../api/adminApi";
import type { AdminAppointmentDto, AdminMetrics } from "../api/types";
import { AdminStatCard } from "../components/AdminStatCard";
import { Card } from "../components/Card";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import {
  CalendarIcon,
  CheckCircleIcon,
  PlusIcon,
  StethoscopeIcon,
  UserCheckIcon,
  XCircleIcon,
} from "../components/Icons";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAuth } from "../context/useAuth";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import {
  formatAppointmentStatus,
  getStatusBadgeClass,
} from "../utils/appointmentFormat";
import { formatCairoSlotSummary } from "../utils/dateTime";

const UPCOMING_PAGE_SIZE = 100;
const NEXT_APPOINTMENTS_LIMIT = 5;

interface DoctorStats {
  total: number;
  active: number;
}

async function loadDoctorStats(): Promise<DoctorStats> {
  const { doctors } = await listAdminDoctors();
  return {
    total: doctors.length,
    active: doctors.filter((doctor) => doctor.isActive).length,
  };
}

async function loadUpcomingConfirmedTotal(): Promise<number> {
  const response = await listAdminAppointments({
    status: "confirmed",
    from: new Date().toISOString(),
    page: 1,
    pageSize: 1,
  });
  return response.total;
}

async function loadConfirmedTotal(): Promise<number> {
  const response = await listAdminAppointments({
    status: "confirmed",
    page: 1,
    pageSize: 1,
  });
  return response.total;
}

async function loadCancelledTotal(): Promise<number> {
  const response = await listAdminAppointments({
    status: "cancelled",
    page: 1,
    pageSize: 1,
  });
  return response.total;
}

async function loadNextAppointments(): Promise<AdminAppointmentDto[]> {
  const from = new Date().toISOString();
  const firstPage = await listAdminAppointments({
    status: "confirmed",
    from,
    page: 1,
    pageSize: UPCOMING_PAGE_SIZE,
  });
  if (firstPage.total === 0) {
    return [];
  }

  const lastPageNumber = Math.ceil(firstPage.total / UPCOMING_PAGE_SIZE);
  const lastPage =
    lastPageNumber === 1
      ? firstPage
      : await listAdminAppointments({
          status: "confirmed",
          from,
          page: lastPageNumber,
          pageSize: UPCOMING_PAGE_SIZE,
        });

  return lastPage.items.slice().reverse().slice(0, NEXT_APPOINTMENTS_LIMIT);
}

function formatEgp(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  return `${amount} EGP`;
}

function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${value}%`;
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const doctorStats = useAsyncQuery("admin-dashboard-doctors", loadDoctorStats);
  const metrics = useAsyncQuery<AdminMetrics>(
    "admin-dashboard-metrics",
    getAdminMetrics,
  );
  const upcomingConfirmed = useAsyncQuery(
    "admin-dashboard-upcoming-confirmed",
    loadUpcomingConfirmedTotal,
  );
  const confirmedTotal = useAsyncQuery(
    "admin-dashboard-confirmed",
    loadConfirmedTotal,
  );
  const cancelledTotal = useAsyncQuery(
    "admin-dashboard-cancelled",
    loadCancelledTotal,
  );
  const nextAppointments = useAsyncQuery(
    "admin-dashboard-next-appointments",
    loadNextAppointments,
  );

  const greeting = user?.name
    ? `${ar.admin.dashboard.greetingPrefix} ${user.name}`
    : ar.admin.dashboard.defaultGreeting;

  return (
    <div className="d-flex flex-column gap-4">
      <Card className="cf-admin-greeting-card">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div className="min-w-0">
            <p className="cf-eyebrow mb-1">{ar.admin.eyebrow}</p>
            <h1 className="h3 fw-bold mb-1">{greeting}</h1>
            <p className="text-secondary mb-0">{ar.admin.dashboard.subtitle}</p>
          </div>

          <div className="cf-admin-page-actions d-flex flex-wrap gap-2">
            <Link to="/admin/doctors/new" className="btn cf-btn-primary">
              <PlusIcon size={18} />
              <span className="ms-1">{ar.admin.dashboard.addDoctorAction}</span>
            </Link>
            <Link to="/admin/appointments" className="btn cf-btn-outline">
              <CalendarIcon size={18} />
              <span className="ms-1">
                {ar.admin.dashboard.viewAppointmentsAction}
              </span>
            </Link>
          </div>
        </div>
      </Card>

      <section aria-label={ar.admin.dashboard.statsSectionLabel}>
        <div className="row g-3">
          <div className="col-12 col-sm-6 col-xl-4">
            <AdminStatCard
              title={ar.admin.dashboard.totalDoctorsLabel}
              icon={<StethoscopeIcon size={20} />}
              value={doctorStats.data?.total ?? null}
              unitLabel={ar.admin.dashboard.totalDoctorsUnit}
              emptyLabel={ar.admin.dashboard.totalDoctorsEmpty}
              loading={doctorStats.loading}
              error={doctorStats.error?.message ?? null}
              onRetry={doctorStats.retry}
            />
          </div>

          <div className="col-12 col-sm-6 col-xl-4">
            <AdminStatCard
              title={ar.admin.dashboard.activeDoctorsLabel}
              icon={<UserCheckIcon size={20} />}
              tone="success"
              value={doctorStats.data?.active ?? null}
              unitLabel={ar.admin.dashboard.activeDoctorsUnit}
              emptyLabel={ar.admin.dashboard.activeDoctorsEmpty}
              loading={doctorStats.loading}
              error={doctorStats.error?.message ?? null}
              onRetry={doctorStats.retry}
            />
          </div>

          <div className="col-12 col-sm-6 col-xl-4">
            <AdminStatCard
              title={ar.admin.dashboard.upcomingConfirmedLabel}
              icon={<CalendarIcon size={20} />}
              tone="info"
              value={upcomingConfirmed.data}
              unitLabel={ar.admin.dashboard.upcomingConfirmedUnit}
              emptyLabel={ar.admin.dashboard.upcomingConfirmedEmpty}
              loading={upcomingConfirmed.loading}
              error={upcomingConfirmed.error?.message ?? null}
              onRetry={upcomingConfirmed.retry}
            />
          </div>

          <div className="col-12 col-sm-6 col-xl-6">
            <AdminStatCard
              title={ar.admin.dashboard.allConfirmedLabel}
              icon={<CheckCircleIcon size={20} />}
              tone="success"
              value={confirmedTotal.data}
              unitLabel={ar.admin.dashboard.allConfirmedUnit}
              emptyLabel={ar.admin.dashboard.allConfirmedEmpty}
              loading={confirmedTotal.loading}
              error={confirmedTotal.error?.message ?? null}
              onRetry={confirmedTotal.retry}
            />
          </div>

          <div className="col-12 col-sm-6 col-xl-6">
            <AdminStatCard
              title={ar.admin.dashboard.cancelledLabel}
              icon={<XCircleIcon size={20} />}
              tone="danger"
              value={cancelledTotal.data}
              unitLabel={ar.admin.dashboard.cancelledUnit}
              emptyLabel={ar.admin.dashboard.cancelledEmpty}
              loading={cancelledTotal.loading}
              error={cancelledTotal.error?.message ?? null}
              onRetry={cancelledTotal.retry}
            />
          </div>
        </div>
      </section>

      <Card>
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3">
          <div>
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.dashboard.metricsTitle}
            </h2>
            <p className="text-secondary small mb-0">
              {ar.admin.dashboard.metricsSubtitle}
            </p>
          </div>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-12 col-sm-6 col-xl-3">
            <AdminStatCard
              title={ar.admin.dashboard.collectionsTodayLabel}
              icon={<CheckCircleIcon size={20} />}
              tone="success"
              value={metrics.data?.collectionsToday.net ?? null}
              valueText={
                metrics.data
                  ? formatEgp(metrics.data.collectionsToday.net)
                  : undefined
              }
              unitLabel={ar.admin.dashboard.collectionsTodayUnit}
              emptyLabel={ar.admin.dashboard.collectionsTodayEmpty}
              loading={metrics.loading}
              error={metrics.error?.message ?? null}
              onRetry={metrics.retry}
            />
          </div>
          <div className="col-12 col-sm-6 col-xl-3">
            <AdminStatCard
              title={ar.admin.dashboard.cashTodayLabel}
              icon={<CheckCircleIcon size={20} />}
              value={metrics.data?.collectionsToday.cashPaid ?? null}
              valueText={
                metrics.data
                  ? formatEgp(metrics.data.collectionsToday.cashPaid)
                  : undefined
              }
              unitLabel={ar.admin.dashboard.cashTodayUnit}
              emptyLabel={ar.admin.dashboard.cashTodayEmpty}
              loading={metrics.loading}
              error={metrics.error?.message ?? null}
              onRetry={metrics.retry}
            />
          </div>
          <div className="col-12 col-sm-6 col-xl-3">
            <AdminStatCard
              title={ar.admin.dashboard.onlineTodayLabel}
              icon={<CheckCircleIcon size={20} />}
              tone="info"
              value={metrics.data?.collectionsToday.onlinePaid ?? null}
              valueText={
                metrics.data
                  ? formatEgp(metrics.data.collectionsToday.onlinePaid)
                  : undefined
              }
              unitLabel={ar.admin.dashboard.onlineTodayUnit}
              emptyLabel={ar.admin.dashboard.onlineTodayEmpty}
              loading={metrics.loading}
              error={metrics.error?.message ?? null}
              onRetry={metrics.retry}
            />
          </div>
          <div className="col-12 col-sm-6 col-xl-3">
            <AdminStatCard
              title={ar.admin.dashboard.refundsTodayLabel}
              icon={<XCircleIcon size={20} />}
              tone="danger"
              value={metrics.data?.collectionsToday.refunds ?? null}
              valueText={
                metrics.data
                  ? formatEgp(metrics.data.collectionsToday.refunds)
                  : undefined
              }
              unitLabel={ar.admin.dashboard.refundsTodayUnit}
              emptyLabel={ar.admin.dashboard.refundsTodayEmpty}
              loading={metrics.loading}
              error={metrics.error?.message ?? null}
              onRetry={metrics.retry}
            />
          </div>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-12 col-md-4">
            <AdminStatCard
              title={ar.admin.dashboard.attendanceRateLabel}
              icon={<UserCheckIcon size={20} />}
              tone="success"
              value={metrics.data?.last30Days.attendanceRate ?? null}
              valueText={
                metrics.data
                  ? formatPercent(metrics.data.last30Days.attendanceRate)
                  : undefined
              }
              unitLabel={ar.admin.dashboard.attendanceRateUnit}
              emptyLabel={ar.admin.dashboard.attendanceRateEmpty}
              loading={metrics.loading}
              error={metrics.error?.message ?? null}
              onRetry={metrics.retry}
            />
          </div>
          <div className="col-12 col-md-4">
            <AdminStatCard
              title={ar.admin.dashboard.cancellationRateLabel}
              icon={<XCircleIcon size={20} />}
              tone="danger"
              value={metrics.data?.last30Days.cancellationRate ?? null}
              valueText={
                metrics.data
                  ? formatPercent(metrics.data.last30Days.cancellationRate)
                  : undefined
              }
              unitLabel={ar.admin.dashboard.cancellationRateUnit}
              emptyLabel={ar.admin.dashboard.cancellationRateEmpty}
              loading={metrics.loading}
              error={metrics.error?.message ?? null}
              onRetry={metrics.retry}
            />
          </div>
          <div className="col-12 col-md-4">
            <AdminStatCard
              title={ar.admin.dashboard.noShowRateLabel}
              icon={<XCircleIcon size={20} />}
              tone="danger"
              value={metrics.data?.last30Days.noShowRate ?? null}
              valueText={
                metrics.data
                  ? formatPercent(metrics.data.last30Days.noShowRate)
                  : undefined
              }
              unitLabel={ar.admin.dashboard.noShowRateUnit}
              emptyLabel={ar.admin.dashboard.noShowRateEmpty}
              loading={metrics.loading}
              error={metrics.error?.message ?? null}
              onRetry={metrics.retry}
            />
          </div>
        </div>

        <h3 className="h6 fw-bold mb-2">
          {ar.admin.dashboard.todayAppointmentsTitle}
        </h3>
        {metrics.loading ? (
          <div className="d-flex justify-content-center py-3">
            <Spinner label={ar.common.loading} />
          </div>
        ) : metrics.error ? (
          <ErrorState
            title={ar.admin.dashboard.metricsTitle}
            message={metrics.error.message}
            onRetry={metrics.retry}
          />
        ) : !metrics.data || metrics.data.today.perDoctor.length === 0 ? (
          <EmptyState title={ar.admin.dashboard.todayAppointmentsEmpty} />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">{ar.admin.dashboard.todayColumnDoctor}</th>
                  <th scope="col">{ar.admin.dashboard.todayColumnTotal}</th>
                  <th scope="col">{ar.admin.dashboard.todayColumnConfirmed}</th>
                  <th scope="col">{ar.admin.dashboard.todayColumnCheckedIn}</th>
                  <th scope="col">{ar.admin.dashboard.todayColumnCancelled}</th>
                  <th scope="col">{ar.admin.dashboard.todayColumnNoShow}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.data.today.perDoctor.map((row) => (
                  <tr key={row.doctorId}>
                    <td className="fw-semibold">{row.nameAr}</td>
                    <td>{row.total}</td>
                    <td>{row.confirmed}</td>
                    <td>{row.checkedIn}</td>
                    <td>{row.cancelled}</td>
                    <td>{row.noShow}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3">
          <div>
            <h2 className="h5 fw-bold mb-1">
              {ar.admin.dashboard.nextAppointmentsTitle}
            </h2>
            <p className="text-secondary small mb-0">
              {ar.admin.dashboard.nextAppointmentsSubtitle}
            </p>
          </div>
          <Link
            to="/admin/appointments"
            className="btn cf-btn-outline btn-sm flex-shrink-0"
          >
            {ar.admin.dashboard.viewAllAppointments}
          </Link>
        </div>

        {nextAppointments.loading && <Spinner label={ar.common.loading} />}

        {!nextAppointments.loading && nextAppointments.error && (
          <ErrorState
            title={ar.admin.dashboard.nextAppointmentsErrorTitle}
            message={nextAppointments.error.message}
            onRetry={nextAppointments.retry}
          />
        )}

        {!nextAppointments.loading &&
          !nextAppointments.error &&
          (nextAppointments.data?.length ?? 0) === 0 && (
            <EmptyState
              title={ar.admin.dashboard.nextAppointmentsEmptyTitle}
              description={ar.admin.dashboard.nextAppointmentsEmptyDescription}
            />
          )}

        {!nextAppointments.loading &&
          !nextAppointments.error &&
          (nextAppointments.data?.length ?? 0) > 0 && (
            <ul className="cf-next-appt-list list-unstyled mb-0">
              {nextAppointments.data?.map((appointment) => (
                <li key={appointment.code} className="cf-next-appt-item">
                  <div className="min-w-0">
                    <div className="fw-bold mb-1">
                      {appointment.patientName}
                    </div>
                    <div className="small text-secondary mb-1">
                      {appointment.doctor.nameAr}
                    </div>
                    <div className="small fw-semibold text-primary">
                      {formatCairoSlotSummary(appointment.startsAt)}
                    </div>
                  </div>

                  <div className="cf-next-appt-meta">
                    <span className="cf-badge cf-badge-neutral" dir="ltr">
                      {appointment.code}
                    </span>
                    <span className={getStatusBadgeClass("confirmed")}>
                      {formatAppointmentStatus("confirmed")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </Card>
    </div>
  );
}
