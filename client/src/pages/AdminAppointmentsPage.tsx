import { useCallback, useState, type FormEvent } from "react";
import {
  cancelAdminAppointment,
  listAdminAppointments,
  markAdminNoShow,
  rescheduleAdminAppointment,
} from "../api/adminApi";
import { fetchDoctorSlots } from "../api/publicApi";
import type {
  AdminAppointmentDto,
  AppointmentStatus,
  PaymentMethod,
  PaymentStatus,
} from "../api/types";
import { AdminPageHeader } from "../components/AdminPageHeader";
import { AdminPaymentsPanel } from "../components/AdminPaymentsPanel";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormField } from "../components/FormField";
import { Pagination } from "../components/Pagination";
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

const PAGE_SIZE = 20;

const STATUS_OPTIONS: readonly AppointmentStatus[] = [
  "confirmed",
  "cancelled",
  "no_show",
];
const PAYMENT_STATUS_OPTIONS: readonly PaymentStatus[] = [
  "pending",
  "paid",
  "refund_pending",
  "refunded",
  "failed",
];
const PAYMENT_METHOD_OPTIONS: readonly PaymentMethod[] = ["cash", "online"];

interface Filters {
  q: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
}

const EMPTY_FILTERS: Filters = {
  q: "",
  status: "",
  paymentStatus: "",
  paymentMethod: "",
};

export default function AdminAppointmentsPage() {
  const [draftFilters, setDraftFilters] = useState<Filters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [updatedAppointments, setUpdatedAppointments] = useState<
    Record<string, AdminAppointmentDto>
  >({});
  const [cancelTarget, setCancelTarget] = useState<AdminAppointmentDto | null>(
    null,
  );
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [paymentsTarget, setPaymentsTarget] =
    useState<AdminAppointmentDto | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AdminAppointmentDto | null>(null);
  const [rescheduleSlots, setRescheduleSlots] = useState<
    Array<{ startsAt: string; endsAt: string }>
  >([]);
  const [rescheduleSlot, setRescheduleSlot] = useState("");
  const [rescheduleBusy, setRescheduleBusy] = useState(false);

  const load = useCallback(
    () =>
      listAdminAppointments({
        ...appliedFilters,
        page,
        pageSize: PAGE_SIZE,
      }),
    [appliedFilters, page],
  );
  const { data, loading, error, retry } = useAsyncQuery(
    `admin-appointments:${JSON.stringify(appliedFilters)}:${page}`,
    load,
  );

  const items = (data?.items ?? []).map(
    (item) => updatedAppointments[item.id] ?? item,
  );

  const updateFilter = (field: keyof Filters, value: string) => {
    setDraftFilters((previous) => ({ ...previous, [field]: value }));
  };

  const handleApplyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAppliedFilters({ ...draftFilters });
    setPage(1);
  };

  const handleResetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const handleCancel = async () => {
    if (!cancelTarget) {
      return;
    }
    setCancelling(true);
    setCancelError(null);
    try {
      const updated = await cancelAdminAppointment(cancelTarget.id);
      setUpdatedAppointments((previous) => ({
        ...previous,
        [updated.id]: updated,
      }));
      setSuccessMessage(ar.admin.appointments.cancelSuccess);
      setCancelTarget(null);
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setCancelling(false);
    }
  };

  const openReschedule = async (appointment: AdminAppointmentDto) => {
    setRescheduleTarget(appointment);
    setRescheduleSlot("");
    setCancelError(null);
    try {
      const data = await fetchDoctorSlots(appointment.doctor.id);
      setRescheduleSlots(
        data.days
          .flatMap((d) =>
            d.slots.map((s) => ({ startsAt: s.startsAt, endsAt: s.startsAt })),
          )
          .filter((s) => s.startsAt !== appointment.startsAt),
      );
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlot) return;
    setRescheduleBusy(true);
    setCancelError(null);
    try {
      const updated = await rescheduleAdminAppointment(
        rescheduleTarget.id,
        rescheduleSlot,
      );
      setUpdatedAppointments((p) => ({ ...p, [updated.id]: updated }));
      setSuccessMessage(ar.admin.appointments.actionRescheduleSuccess);
      setRescheduleTarget(null);
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setRescheduleBusy(false);
    }
  };

  const handleNoShow = async (appointment: AdminAppointmentDto) => {
    setCancelError(null);
    try {
      const updated = await markAdminNoShow(appointment.id);
      setUpdatedAppointments((p) => ({ ...p, [updated.id]: updated }));
      setSuccessMessage(ar.admin.appointments.actionNoShowSuccess);
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    }
  };

  return (
    <div>
      <AdminPageHeader
        title={ar.admin.appointmentsPageTitle}
        subtitle={ar.admin.appointmentsPageSubtitle}
        actions={
          <Button type="button" variant="outline" onClick={retry}>
            {ar.admin.refreshButton}
          </Button>
        }
      />
      <section>
        <div className="container px-0">
          <Alert variant="info" className="mb-4">
            {ar.admin.appointments.noClinicalNotice}
          </Alert>

          {successMessage && (
            <Alert variant="success" className="mb-4">
              {successMessage}
            </Alert>
          )}

          <Card className="mb-4">
            <form
              noValidate
              onSubmit={(event) => void handleApplyFilters(event)}
            >
              <div className="row g-3">
                <div className="col-12 col-lg-6">
                  <FormField
                    id="admin-appointments-search"
                    label={ar.admin.appointments.searchLabel}
                  >
                    {({ id, describedBy }) => (
                      <input
                        id={id}
                        type="search"
                        className="form-control cf-form-control"
                        value={draftFilters.q}
                        placeholder={ar.admin.appointments.searchPlaceholder}
                        aria-describedby={describedBy}
                        onChange={(event) =>
                          updateFilter("q", event.target.value)
                        }
                      />
                    )}
                  </FormField>
                </div>

                <div className="col-6 col-lg-2">
                  <FormField
                    id="admin-appointments-status"
                    label={ar.admin.appointments.statusLabel}
                  >
                    {({ id }) => (
                      <select
                        id={id}
                        className="form-select cf-form-control"
                        value={draftFilters.status}
                        onChange={(event) =>
                          updateFilter("status", event.target.value)
                        }
                      >
                        <option value="">
                          {ar.admin.appointments.allOption}
                        </option>
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {formatAppointmentStatus(status)}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>
                </div>

                <div className="col-6 col-lg-2">
                  <FormField
                    id="admin-appointments-payment-status"
                    label={ar.admin.appointments.paymentStatusLabel}
                  >
                    {({ id }) => (
                      <select
                        id={id}
                        className="form-select cf-form-control"
                        value={draftFilters.paymentStatus}
                        onChange={(event) =>
                          updateFilter("paymentStatus", event.target.value)
                        }
                      >
                        <option value="">
                          {ar.admin.appointments.allOption}
                        </option>
                        {PAYMENT_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {ar.booking.paymentStatusLabels[status]}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>
                </div>

                <div className="col-6 col-lg-2">
                  <FormField
                    id="admin-appointments-payment-method"
                    label={ar.admin.appointments.paymentMethodLabel}
                  >
                    {({ id }) => (
                      <select
                        id={id}
                        className="form-select cf-form-control"
                        value={draftFilters.paymentMethod}
                        onChange={(event) =>
                          updateFilter("paymentMethod", event.target.value)
                        }
                      >
                        <option value="">
                          {ar.admin.appointments.allOption}
                        </option>
                        {PAYMENT_METHOD_OPTIONS.map((method) => (
                          <option key={method} value={method}>
                            {ar.booking.paymentMethodLabels[method]}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>
                </div>
              </div>

              <div className="d-flex flex-wrap gap-2">
                <Button type="submit">
                  {ar.admin.appointments.applyButton}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetFilters}
                >
                  {ar.admin.appointments.resetButton}
                </Button>
              </div>
            </form>
          </Card>

          {loading && <Spinner label={ar.admin.appointments.loading} />}

          {!loading && error && (
            <ErrorState
              title={ar.admin.appointments.loadError}
              message={error.message}
              onRetry={retry}
            />
          )}

          {!loading && data && items.length === 0 && (
            <EmptyState
              title={ar.admin.appointments.emptyTitle}
              description={ar.admin.appointments.emptyBody}
            />
          )}

          {!loading && data && items.length > 0 && (
            <>
              <p className="text-secondary small mb-2">
                {`${ar.admin.appointments.totalLabel}: ${data.total}`}
              </p>

              <Card className="p-0">
                <div className="table-responsive">
                  <table className="table align-middle mb-0 cf-admin-table">
                    <thead>
                      <tr>
                        <th scope="col">{ar.admin.appointments.tableWhen}</th>
                        <th scope="col">{ar.admin.appointments.tableCode}</th>
                        <th scope="col">
                          {ar.admin.appointments.tablePatient}
                        </th>
                        <th scope="col">{ar.admin.appointments.tableDoctor}</th>
                        <th scope="col">
                          {ar.admin.appointments.tablePayment}
                        </th>
                        <th scope="col">
                          {ar.admin.appointments.tableCheckIn}
                        </th>
                        <th scope="col">{ar.admin.appointments.tableStatus}</th>
                        <th scope="col">
                          {ar.admin.appointments.tableActions}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((appointment) => (
                        <tr key={appointment.id}>
                          <td
                            data-label={ar.admin.appointments.tableWhen}
                            className="small text-nowrap"
                          >
                            {formatCairoSlotSummary(appointment.startsAt)}
                          </td>
                          <td
                            data-label={ar.admin.appointments.tableCode}
                            className="cf-ltr-inline fw-semibold"
                          >
                            {appointment.code}
                          </td>
                          <td data-label={ar.admin.appointments.tablePatient}>
                            <div className="fw-semibold">
                              {appointment.patientName}
                            </div>
                            <div className="small text-secondary cf-ltr-inline">
                              {appointment.patientPhone}
                            </div>
                            {appointment.bookedByName && (
                              <div className="small text-secondary">
                                {`${ar.employeeDesk.bookedByLabel}: ${appointment.bookedByName}`}
                              </div>
                            )}
                          </td>
                          <td data-label={ar.admin.appointments.tableDoctor}>
                            <div className="fw-semibold">
                              {appointment.doctor.nameAr}
                            </div>
                            <div className="small text-secondary">
                              {appointment.doctor.clinicName}
                            </div>
                          </td>
                          <td data-label={ar.admin.appointments.tablePayment}>
                            <span
                              className={`cf-badge ${getPaymentBadgeClass(
                                appointment.paymentStatus,
                              )}`}
                            >
                              {formatPaymentBadgeLabel(
                                appointment.paymentMethod,
                                appointment.paymentStatus,
                              )}
                            </span>
                          </td>
                          <td data-label={ar.admin.appointments.tableCheckIn}>
                            <span
                              className={`cf-badge ${getCheckInBadgeClass(
                                appointment.checkedInAt,
                              )}`}
                            >
                              {formatCheckInBadgeLabel(appointment.checkedInAt)}
                            </span>
                          </td>
                          <td data-label={ar.admin.appointments.tableStatus}>
                            <span
                              className={`cf-badge ${getStatusBadgeClass(
                                appointment.status,
                              )}`}
                            >
                              {formatAppointmentStatus(appointment.status)}
                            </span>
                          </td>
                          <td data-label={ar.admin.appointments.tableActions}>
                            <div
                              className="cf-appointment-actions"
                              role="group"
                              aria-label={ar.admin.appointments.tableActions}
                            >
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setPaymentsTarget(appointment)}
                              >
                                {ar.admin.appointments.paymentsButton}
                              </Button>
                              {appointment.status === "confirmed" && (
                                <>
                                  {appointment.canCancel &&
                                    !appointment.checkedInAt && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() =>
                                          void openReschedule(appointment)
                                        }
                                      >
                                        {ar.admin.appointments.actionReschedule}
                                      </Button>
                                    )}
                                  {!appointment.checkedInAt && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      onClick={() =>
                                        void handleNoShow(appointment)
                                      }
                                    >
                                      {ar.admin.appointments.actionNoShow}
                                    </Button>
                                  )}
                                  {appointment.canCancel && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      onClick={() => {
                                        setCancelError(null);
                                        setCancelTarget(appointment);
                                      }}
                                    >
                                      {ar.admin.appointments.cancelButton}
                                    </Button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Pagination
                page={data.page}
                total={data.total}
                pageSize={data.pageSize}
                onPageChange={setPage}
              />
            </>
          )}

          {paymentsTarget && (
            <AdminPaymentsPanel
              key={paymentsTarget.id}
              appointment={
                updatedAppointments[paymentsTarget.id] ?? paymentsTarget
              }
              onClose={() => setPaymentsTarget(null)}
            />
          )}
        </div>
      </section>

      <ConfirmDialog
        open={cancelTarget !== null}
        title={ar.admin.appointments.cancelDialogTitle}
        description={ar.admin.appointments.cancelDialogBody}
        confirmLabel={ar.admin.appointments.cancelDialogConfirm}
        cancelLabel={ar.admin.appointments.cancelDialogClose}
        loading={cancelling}
        error={cancelError}
        onConfirm={() => void handleCancel()}
        onClose={() => setCancelTarget(null)}
      />

      {rescheduleTarget && (
        <div
          className="cf-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !rescheduleBusy)
              setRescheduleTarget(null);
          }}
        >
          <div className="cf-modal-panel" role="dialog" aria-modal="true">
            <h2 className="h5 fw-bold mb-2">
              {ar.admin.appointments.actionReschedule}
            </h2>
            <p className="text-secondary mb-3">
              {rescheduleTarget.code} — {rescheduleTarget.patientName}
            </p>
            {cancelError && (
              <Alert variant="danger" className="mb-3">
                {cancelError}
              </Alert>
            )}
            <label className="form-label fw-semibold">
              {ar.lookup.rescheduleSelectSlot}
            </label>
            <select
              className="form-select cf-form-control mb-3"
              value={rescheduleSlot}
              onChange={(e) => setRescheduleSlot(e.target.value)}
            >
              <option value="">{ar.lookup.rescheduleSelectSlot}</option>
              {rescheduleSlots.map((s) => (
                <option key={s.startsAt} value={s.startsAt}>
                  {new Date(s.startsAt).toLocaleString("ar-EG")}
                </option>
              ))}
            </select>
            <div className="d-flex flex-wrap justify-content-end gap-2">
              <Button
                variant="outline"
                type="button"
                disabled={rescheduleBusy}
                onClick={() => setRescheduleTarget(null)}
              >
                {ar.common.close}
              </Button>
              <Button
                type="button"
                disabled={rescheduleBusy || !rescheduleSlot}
                onClick={() => void handleReschedule()}
              >
                {rescheduleBusy
                  ? ar.common.loading
                  : ar.admin.appointments.actionReschedule}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
