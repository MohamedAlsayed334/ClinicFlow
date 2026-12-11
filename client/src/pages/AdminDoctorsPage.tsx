import { useState } from "react";
import { Link } from "react-router-dom";
import {
  deactivateAdminDoctor,
  listAdminDoctors,
  permanentlyDeleteAdminDoctor,
  setAdminDoctorActive,
} from "../api/adminApi";
import type { AdminDoctorDto } from "../api/types";
import { AdminPageHeader } from "../components/AdminPageHeader";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DoctorImage } from "../components/DoctorImage";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";
import { scheduleSummary } from "../utils/schedule";

export default function AdminDoctorsPage() {
  const { data, loading, error, retry } = useAsyncQuery(
    "admin-doctors",
    listAdminDoctors,
  );
  const [updatedDoctors, setUpdatedDoctors] = useState<
    Record<string, AdminDoctorDto>
  >({});
  const [deletedDoctors, setDeletedDoctors] = useState<Record<string, boolean>>(
    {},
  );
  const [actionTarget, setActionTarget] = useState<{
    doctor: AdminDoctorDto;
    kind: "deactivate" | "delete";
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const doctors = (data?.doctors ?? [])
    .filter((doctor) => !deletedDoctors[doctor.id])
    .map((doctor) => updatedDoctors[doctor.id] ?? doctor);

  const applyUpdatedDoctor = (updated: AdminDoctorDto) => {
    setUpdatedDoctors((previous) => ({
      ...previous,
      [updated.id]: updated,
    }));
  };

  const handleReactivate = async (doctor: AdminDoctorDto) => {
    setReactivatingId(doctor.id);
    setSuccessMessage(null);
    try {
      const updated = await setAdminDoctorActive(doctor.id, true);
      applyUpdatedDoctor(updated);
      setSuccessMessage(ar.admin.reactivateSuccess);
    } catch (err) {
      setSuccessMessage(null);
      setActionError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setReactivatingId(null);
    }
  };

  const handleConfirmAction = async () => {
    if (!actionTarget) {
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      if (actionTarget.kind === "delete") {
        const deleted = await permanentlyDeleteAdminDoctor(
          actionTarget.doctor.id,
        );
        setDeletedDoctors((previous) => ({
          ...previous,
          [deleted.id]: true,
        }));
        setSuccessMessage(ar.admin.deleteDoctorSuccess);
      } else {
        const updated = await deactivateAdminDoctor(actionTarget.doctor.id);
        applyUpdatedDoctor(updated);
        setSuccessMessage(ar.admin.deactivateSuccess);
      }
      setActionTarget(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        title={ar.admin.doctorsPageTitle}
        subtitle={ar.admin.doctorsPageSubtitle}
        actions={
          <>
            <Button type="button" variant="outline" onClick={retry}>
              {ar.admin.refreshButton}
            </Button>
            <Link to="/admin/doctors/new" className="btn cf-btn-primary">
              {ar.admin.addDoctorButton}
            </Link>
          </>
        }
      />
      <section>
        <div className="container px-0">
          {successMessage && (
            <Alert variant="success" className="mb-4">
              {successMessage}
            </Alert>
          )}

          {actionError && !actionTarget && (
            <Alert variant="danger" className="mb-4">
              {actionError}
            </Alert>
          )}

          {loading && <Spinner label={ar.admin.loadingDoctors} />}

          {!loading && error && (
            <ErrorState
              title={ar.admin.loadDoctorsError}
              message={error.message}
              onRetry={retry}
            />
          )}

          {!loading && data && doctors.length === 0 && (
            <EmptyState
              title={ar.admin.emptyDoctorsTitle}
              description={ar.admin.emptyDoctorsBody}
              action={
                <Link to="/admin/doctors/new" className="btn cf-btn-primary">
                  {ar.admin.addDoctorButton}
                </Link>
              }
            />
          )}

          {!loading && data && doctors.length > 0 && (
            <Card className="p-0">
              <div className="table-responsive">
                <table className="table align-middle mb-0 cf-admin-table">
                  <thead>
                    <tr>
                      <th scope="col">{ar.admin.tableDoctor}</th>
                      <th scope="col">{ar.admin.tableSpecialty}</th>
                      <th scope="col">{ar.admin.tableFee}</th>
                      <th scope="col">{ar.admin.tableSchedule}</th>
                      <th scope="col">{ar.admin.tableStatus}</th>
                      <th scope="col">{ar.admin.tableActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doctors.map((doctor) => (
                      <tr key={doctor.id}>
                        <td data-label={ar.admin.tableDoctor}>
                          <div className="d-flex align-items-center gap-2">
                            <DoctorImage
                              nameAr={doctor.nameAr}
                              imageUrl={doctor.imageUrl}
                            />
                            <div>
                              <div className="fw-bold">{doctor.nameAr}</div>
                              <div className="small text-secondary">
                                {doctor.titleAr}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td data-label={ar.admin.tableSpecialty}>
                          <div className="fw-semibold">
                            {doctor.specialty?.nameAr ?? "—"}
                          </div>
                        </td>
                        <td
                          data-label={ar.admin.tableFee}
                          className="cf-ltr-inline fw-semibold"
                        >
                          {`${doctor.consultationFee} ${ar.common.currency}`}
                        </td>
                        <td
                          data-label={ar.admin.tableSchedule}
                          className="small text-secondary"
                        >
                          {scheduleSummary(doctor.weeklySchedule)}
                        </td>
                        <td data-label={ar.admin.tableStatus}>
                          <div className="d-flex flex-column gap-1">
                            <span
                              className={`cf-badge ${
                                doctor.isActive
                                  ? "cf-badge-success"
                                  : "cf-badge-neutral"
                              }`}
                            >
                              {doctor.isActive
                                ? ar.admin.activeBadge
                                : ar.admin.inactiveBadge}
                            </span>
                            <span
                              className={`cf-badge ${
                                doctor.hasAccount
                                  ? "cf-badge-success"
                                  : "cf-badge-neutral"
                              }`}
                            >
                              {doctor.hasAccount
                                ? ar.admin.accountBadge
                                : ar.admin.noAccountBadge}
                            </span>
                          </div>
                        </td>
                        <td data-label={ar.admin.tableActions}>
                          <div className="d-flex flex-wrap gap-2">
                            <Link
                              to={`/admin/doctors/${encodeURIComponent(
                                doctor.id,
                              )}/edit`}
                              className="btn cf-btn-outline"
                            >
                              {ar.admin.editButton}
                            </Link>
                            {doctor.isActive ? (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  setActionError(null);
                                  setActionTarget({
                                    doctor,
                                    kind: "deactivate",
                                  });
                                }}
                              >
                                {ar.admin.deactivateButton}
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                disabled={reactivatingId === doctor.id}
                                onClick={() => void handleReactivate(doctor)}
                              >
                                {ar.admin.reactivateButton}
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="danger"
                              onClick={() => {
                                setActionError(null);
                                setActionTarget({ doctor, kind: "delete" });
                              }}
                            >
                              {ar.admin.deleteDoctorButton}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={actionTarget !== null}
        title={
          actionTarget?.kind === "delete"
            ? ar.admin.deleteDoctorDialogTitle
            : ar.admin.deactivateDialogTitle
        }
        description={
          actionTarget?.kind === "delete"
            ? ar.admin.deleteDoctorDialogBody
            : ar.admin.deactivateDialogBody
        }
        confirmLabel={
          actionTarget?.kind === "delete"
            ? ar.admin.deleteDoctorDialogConfirm
            : ar.admin.deactivateDialogConfirm
        }
        cancelLabel={ar.admin.deactivateDialogClose}
        loading={actionBusy}
        error={actionError}
        onConfirm={() => void handleConfirmAction()}
        onClose={() => setActionTarget(null)}
      />
    </div>
  );
}
