import { useCallback, useEffect, useState } from "react";
import {
  cancelAdminAppointment,
  fetchAdminAppointments,
  fetchAllAdminDoctors,
  isApiError,
  isUnauthorizedError,
} from "../api";
import type {
  AdminAppointment,
  AdminAppointmentListResponse,
  AdminDoctor,
  AppointmentStatus,
  CancelledBy,
} from "../api/types";
import { AdminPageHeader } from "../components/admin";
import { DoctorsIcon, XCircleIcon } from "../components/admin/AdminIcons";
import {
  Alert,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Pagination,
  Spinner,
  StatusPill,
} from "../components/ui";
import { ar } from "../content/ar";
import { formatCairoDateTime, getCairoTodayIsoDate } from "../utils/dateTime";

const PAGE_SIZE = 10;

type StatusFilter = "" | AppointmentStatus;

const STATUS_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: "", label: ar.admin.appointments.allStatuses },
  { value: "confirmed", label: ar.admin.appointments.confirmedStatus },
  { value: "cancelled", label: ar.admin.appointments.cancelledStatus },
];

function getCancelledByLabel(value: CancelledBy | null): string | null {
  if (value === "admin") {
    return ar.admin.appointments.cancelledByAdmin;
  }
  if (value === "patient") {
    return ar.admin.appointments.cancelledByPatient;
  }
  if (value === "guest") {
    return ar.admin.appointments.cancelledByGuest;
  }
  return null;
}

export default function AdminAppointmentsPage() {
  const [data, setData] = useState<AdminAppointmentListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCanRetry, setErrorCanRetry] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [doctorOptions, setDoctorOptions] = useState<AdminDoctor[]>([]);
  const [cancelTarget, setCancelTarget] = useState<AdminAppointment | null>(
    null,
  );
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const cairoToday = getCairoTodayIsoDate();
  const hasFilters = Boolean(statusFilter || doctorFilter || dateFilter);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setError(null);
    setErrorCanRetry(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDoctors() {
      try {
        const doctors = await fetchAllAdminDoctors();
        if (active) {
          setDoctorOptions(doctors);
        }
      } catch {
        if (active) {
          setDoctorOptions([]);
        }
      }
    }

    void loadDoctors();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetchAdminAppointments({
          status: statusFilter || undefined,
          doctorId: doctorFilter || undefined,
          date: dateFilter || undefined,
          page,
          pageSize: PAGE_SIZE,
        });
        if (active) {
          setData(response);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(isApiError(err) ? err.message : ar.errors.generic);
          setErrorCanRetry(!isUnauthorizedError(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [statusFilter, doctorFilter, dateFilter, page, reloadKey]);

  function handleStatusChange(nextStatus: StatusFilter) {
    if (nextStatus === statusFilter) {
      return;
    }
    setLoading(true);
    setStatusFilter(nextStatus);
    setPage(1);
  }

  function handleToggleToday() {
    setLoading(true);
    setDateFilter((prev) => (prev === cairoToday ? "" : cairoToday));
    setPage(1);
  }

  function clearFilters() {
    setLoading(true);
    setStatusFilter("");
    setDoctorFilter("");
    setDateFilter("");
    setPage(1);
  }

  function openCancelDialog(appointment: AdminAppointment) {
    setSuccessMessage(null);
    setCancelError(null);
    setCancelTarget(appointment);
  }

  function closeCancelDialog() {
    if (cancelling) {
      return;
    }
    setCancelTarget(null);
    setCancelError(null);
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) {
      return;
    }

    setCancelling(true);
    setCancelError(null);

    try {
      const response = await cancelAdminAppointment(cancelTarget.code);
      if (statusFilter === "confirmed") {
        setLoading(true);
        if (data && data.items.length === 1 && page > 1) {
          setPage(page - 1);
        } else {
          setReloadKey((prev) => prev + 1);
        }
      } else {
        setData((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((appointment) =>
                  appointment.code === response.appointment.code
                    ? response.appointment
                    : appointment,
                ),
              }
            : prev,
        );
      }
      setCancelTarget(null);
      setSuccessMessage(ar.admin.appointments.cancelSuccess);
    } catch (err) {
      if (isApiError(err)) {
        setCancelError(
          err.code === "ALREADY_CANCELLED"
            ? ar.admin.appointments.alreadyCancelled
            : err.message,
        );
      } else {
        setCancelError(ar.errors.generic);
      }
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div>
      <AdminPageHeader
        title={ar.admin.appointments.title}
        subtitle={ar.admin.appointments.subtitle}
      />

      {successMessage ? (
        <Alert
          variant="success"
          className="mb-3"
          onClose={() => setSuccessMessage(null)}
        >
          {successMessage}
        </Alert>
      ) : null}

      <Card padding="md" className="mb-4">
        <div className="d-flex flex-column gap-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="cf-chip-row align-items-center">
              <span className="cf-form-label">
                {ar.admin.appointments.statusFilterLabel}:
              </span>
              {STATUS_OPTIONS.map((option) => (
                <Chip
                  key={option.label}
                  selected={statusFilter === option.value}
                  onClick={() => handleStatusChange(option.value)}
                >
                  {option.label}
                </Chip>
              ))}
              <Chip
                selected={dateFilter === cairoToday}
                onClick={handleToggleToday}
              >
                {ar.admin.appointments.todayChip}
              </Chip>
            </div>

            <Button
              variant="ghost"
              size="sm"
              disabled={!hasFilters}
              onClick={clearFilters}
            >
              {ar.admin.appointments.clearFilters}
            </Button>
          </div>

          <div className="row g-3 align-items-end">
            <div className="col-12 col-md-6">
              <FormField
                id="admin-doctor-filter"
                label={ar.admin.appointments.doctorFilterLabel}
              >
                <div className="cf-select-wrap">
                  <DoctorsIcon size={18} className="cf-select-icon" />
                  <select
                    id="admin-doctor-filter"
                    className="form-select"
                    value={doctorFilter}
                    onChange={(event) => {
                      setLoading(true);
                      setDoctorFilter(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">{ar.admin.appointments.allDoctors}</option>
                    {doctorOptions.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </FormField>
            </div>

            <div className="col-12 col-md-6">
              <FormField
                id="admin-date-filter"
                label={ar.admin.appointments.dateFilterLabel}
              >
                <input
                  id="admin-date-filter"
                  type="date"
                  className="form-control"
                  value={dateFilter}
                  onChange={(event) => {
                    setLoading(true);
                    setDateFilter(event.target.value);
                    setPage(1);
                  }}
                />
              </FormField>
            </div>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card padding="lg" className="text-center py-5">
          <Spinner />
        </Card>
      ) : error ? (
        <ErrorState
          title={ar.admin.appointments.loadErrorTitle}
          message={error}
          onRetry={errorCanRetry ? retryLoad : undefined}
        />
      ) : data ? (
        <>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <Chip as="span">
              {ar.admin.appointments.resultsPrefix} {data.total}{" "}
              {ar.admin.appointments.resultsSuffix}
            </Chip>
          </div>

          {data.items.length === 0 ? (
            <EmptyState
              title={
                hasFilters
                  ? ar.admin.appointments.emptyTitle
                  : ar.admin.appointments.noAppointmentsTitle
              }
              description={
                hasFilters
                  ? ar.admin.appointments.emptyDescription
                  : ar.admin.appointments.noAppointmentsDescription
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    {ar.admin.appointments.clearFilters}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="cf-table-card">
                <table className="cf-data-table">
                  <thead>
                    <tr>
                      <th scope="col">{ar.admin.appointments.patientColumn}</th>
                      <th scope="col">{ar.admin.appointments.codeColumn}</th>
                      <th scope="col">{ar.admin.appointments.doctorColumn}</th>
                      <th scope="col">{ar.admin.appointments.dateColumn}</th>
                      <th scope="col">{ar.admin.appointments.statusColumn}</th>
                      <th scope="col">{ar.admin.appointments.actionsColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((appointment) => {
                      const cancelledByLabel = getCancelledByLabel(
                        appointment.cancelledBy,
                      );
                      const cancelledDetails = [
                        cancelledByLabel,
                        appointment.cancelledAt
                          ? formatCairoDateTime(appointment.cancelledAt)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <tr key={appointment.code}>
                          <td className="cf-cell-primary">
                            <div className="fw-bold">
                              {appointment.patientName}
                            </div>
                            <div className="small text-body-secondary">
                              <span className="cf-ltr-inline">
                                {appointment.patientPhone}
                              </span>
                            </div>
                          </td>
                          <td data-label={ar.admin.appointments.codeColumn}>
                            <span className="cf-code-chip cf-ltr-inline">
                              {appointment.code}
                            </span>
                          </td>
                          <td data-label={ar.admin.appointments.doctorColumn}>
                            <div className="min-w-0">
                              <div className="fw-semibold">
                                {appointment.doctor.nameAr}
                              </div>
                              <div className="small text-body-secondary">
                                {appointment.doctor.titleAr}
                              </div>
                            </div>
                          </td>
                          <td data-label={ar.admin.appointments.dateColumn}>
                            <span className="fw-semibold">
                              {formatCairoDateTime(appointment.startsAt)}
                            </span>
                          </td>
                          <td data-label={ar.admin.appointments.statusColumn}>
                            <div className="d-flex flex-column align-items-end align-items-lg-start gap-1">
                              <StatusPill
                                label={
                                  appointment.status === "confirmed"
                                    ? ar.admin.appointments.confirmedStatus
                                    : ar.admin.appointments.cancelledStatus
                                }
                                tone={
                                  appointment.status === "confirmed"
                                    ? "success"
                                    : "danger"
                                }
                              />
                              {cancelledDetails ? (
                                <span className="small text-body-secondary">
                                  {cancelledDetails}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td
                            className={`cf-cell-actions ${
                              appointment.canCancel
                                ? ""
                                : "cf-cell-actions--empty"
                            }`}
                          >
                            {appointment.canCancel ? (
                              <button
                                type="button"
                                className="cf-icon-btn cf-icon-btn--danger"
                                aria-label={`${ar.admin.appointments.cancelAction} ${appointment.code}`}
                                onClick={() => openCancelDialog(appointment)}
                              >
                                <XCircleIcon size={18} />
                                <span>
                                  {ar.admin.appointments.cancelAction}
                                </span>
                              </button>
                            ) : (
                              <span
                                className="cf-cell-empty-action text-body-secondary"
                                aria-hidden="true"
                              >
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4">
                <Pagination
                  page={data.page}
                  pageSize={data.pageSize}
                  total={data.total}
                  onPageChange={(nextPage) => {
                    setLoading(true);
                    setPage(nextPage);
                  }}
                />
              </div>
            </>
          )}
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={ar.admin.appointments.cancelConfirmTitle}
        message={ar.admin.appointments.cancelConfirmMessage}
        confirmLabel={ar.admin.appointments.cancelConfirmYes}
        cancelLabel={ar.admin.appointments.cancelConfirmNo}
        busy={cancelling}
        error={cancelError}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={closeCancelDialog}
      />
    </div>
  );
}
