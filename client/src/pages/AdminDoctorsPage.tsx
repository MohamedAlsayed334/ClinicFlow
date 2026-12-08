import { useState } from "react";
import { Link } from "react-router-dom";
import { deactivateAdminDoctor, listAdminDoctors } from "../api/adminApi";
import type { AdminDoctorDto } from "../api/types";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DoctorImage } from "../components/DoctorImage";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { Layout } from "../components/Layout";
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
  const [deactivateTarget, setDeactivateTarget] =
    useState<AdminDoctorDto | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const doctors = (data?.doctors ?? []).map(
    (doctor) => updatedDoctors[doctor.id] ?? doctor,
  );

  const handleDeactivate = async () => {
    if (!deactivateTarget) {
      return;
    }
    setDeactivating(true);
    setDeactivateError(null);
    try {
      const updated = await deactivateAdminDoctor(deactivateTarget.id);
      setUpdatedDoctors((previous) => ({
        ...previous,
        [updated.id]: updated,
      }));
      setSuccessMessage(ar.admin.deactivateSuccess);
      setDeactivateTarget(null);
    } catch (err) {
      setDeactivateError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <Layout>
      <section className="py-4 py-md-5">
        <div className="container">
          <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
            <div>
              <h1 className="h2 fw-bold mb-1">{ar.admin.doctorsPageTitle}</h1>
              <p className="text-secondary mb-0">
                {ar.admin.doctorsPageSubtitle}
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={retry}>
                {ar.admin.refreshButton}
              </Button>
              <Link to="/admin/doctors/new" className="btn cf-btn-primary">
                {ar.admin.addDoctorButton}
              </Link>
            </div>
          </div>

          {successMessage && (
            <Alert variant="success" className="mb-4">
              {successMessage}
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
                      <th scope="col">{ar.admin.tableSpecialtyArea}</th>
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
                        <td data-label={ar.admin.tableSpecialtyArea}>
                          <div className="fw-semibold">
                            {doctor.specialty?.nameAr ?? "—"}
                          </div>
                          <div className="small text-secondary">
                            {doctor.area?.nameAr ?? "—"}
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
                            {doctor.isActive && (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  setDeactivateError(null);
                                  setDeactivateTarget(doctor);
                                }}
                              >
                                {ar.admin.deactivateButton}
                              </Button>
                            )}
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
        open={deactivateTarget !== null}
        title={ar.admin.deactivateDialogTitle}
        description={ar.admin.deactivateDialogBody}
        confirmLabel={ar.admin.deactivateDialogConfirm}
        cancelLabel={ar.admin.deactivateDialogClose}
        loading={deactivating}
        error={deactivateError}
        onConfirm={() => void handleDeactivate()}
        onClose={() => setDeactivateTarget(null)}
      />
    </Layout>
  );
}
