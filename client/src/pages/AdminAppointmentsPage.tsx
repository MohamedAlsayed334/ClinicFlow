import { useCallback, useEffect, useMemo, useState } from "react";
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
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Pagination,
  Spinner,
  StatusPill,
} from "../components/ui";
import { ar } from "../content/ar";
import { formatCairoDateTime } from "../utils/dateTime";

const PAGE_SIZE = 10;

type StatusFilter = "" | AppointmentStatus;

function parseStatusFilter(value: string): StatusFilter {
  return value === "confirmed" || value === "cancelled" ? value : "";
}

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

  const statusLabel = useMemo(() => {
    if (statusFilter === "confirmed") {
      return ar.admin.appointments.confirmedStatus;
    }
    if (statusFilter === "cancelled") {
      return ar.admin.appointments.cancelledStatus;
    }
    return "";
  }, [statusFilter]);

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
    <div className="container py-4 py-md-5">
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
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-4">
            <label htmlFor="admin-status-filter" className="cf-form-label">
              {ar.admin.appointments.statusFilterLabel}
            </label>
            <select
              id="admin-status-filter"
              className="form-select"
              value={statusFilter}
              onChange={(event) => {
                setLoading(true);
                setStatusFilter(parseStatusFilter(event.target.value));
                setPage(1);
              }}
            >
              <option value="">{ar.admin.appointments.allStatuses}</option>
              <option value="confirmed">
                {ar.admin.appointments.confirmedStatus}
              </option>
              <option value="cancelled">
                {ar.admin.appointments.cancelledStatus}
              </option>
            </select>
          </div>

          <div className="col-12 col-md-4">
            <label htmlFor="admin-doctor-filter" className="cf-form-label">
              {ar.admin.appointments.doctorFilterLabel}
            </label>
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

          <div className="col-12 col-md-4">
            <label htmlFor="admin-date-filter" className="cf-form-label">
              {ar.admin.appointments.dateFilterLabel}
            </label>
            <div className="d-flex gap-2">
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
              <Button
                variant="secondary"
                disabled={!hasFilters}
                onClick={clearFilters}
              >
                {ar.admin.appointments.clearFilters}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <Spinner />
        </Card>
      ) : error ? (
        <ErrorState
          title={ar.admin.appointments.loadErrorTitle}
          message={error}
          onRetry={errorCanRetry ? retryLoad : undefined}
        />
      ) : data ? (
        <Card padding="md">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <span className="small text-body-secondary">
              {ar.admin.appointments.resultsPrefix} {data.total}{" "}
              {ar.admin.appointments.resultsSuffix}
            </span>
            {statusLabel ? (
              <StatusPill
                label={statusLabel}
                tone={statusFilter === "confirmed" ? "success" : "danger"}
              />
            ) : null}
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
              <div className="cf-table-wrap">
                <table className="table align-middle mb-0 cf-table">
                  <thead>
                    <tr>
                      <th scope="col">{ar.admin.appointments.codeColumn}</th>
                      <th scope="col">{ar.admin.appointments.patientColumn}</th>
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
                      return (
                        <tr key={appointment.code}>
                          <td className="fw-semibold">{appointment.code}</td>
                          <td>
                            <div className="fw-semibold">
                              {appointment.patientName}
                            </div>
                            <div className="small text-body-secondary">
                              {appointment.patientPhone}
                            </div>
                          </td>
                          <td>
                            <div className="fw-semibold">
                              {appointment.doctor.nameAr}
                            </div>
                            <div className="small text-body-secondary">
                              {appointment.doctor.titleAr}
                            </div>
                          </td>
                          <td className="text-nowrap">
                            {formatCairoDateTime(appointment.startsAt)}
                          </td>
                          <td>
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
                            {appointment.cancelledAt ? (
                              <div className="small text-body-secondary mt-1">
                                {formatCairoDateTime(appointment.cancelledAt)}
                                {cancelledByLabel
                                  ? ` · ${cancelledByLabel}`
                                  : ""}
                              </div>
                            ) : null}
                          </td>
                          <td>
                            {appointment.canCancel ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-danger"
                                aria-label={`${ar.admin.appointments.cancelAction} ${appointment.code}`}
                                onClick={() => openCancelDialog(appointment)}
                              >
                                {ar.admin.appointments.cancelAction}
                              </Button>
                            ) : (
                              <span className="text-body-secondary">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-3">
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
        </Card>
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
