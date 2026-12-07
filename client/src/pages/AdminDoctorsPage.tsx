import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  deleteAdminDoctor,
  fetchAllAdminDoctors,
  isApiError,
  isUnauthorizedError,
} from "../api";
import type { AdminDoctor } from "../api/types";
import { AdminPageHeader } from "../components/admin";
import {
  Alert,
  Avatar,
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

const PAGE_SIZE = 10;

type DoctorFlash = "created" | "updated";

function readFlash(state: unknown): DoctorFlash | null {
  if (typeof state !== "object" || state === null) {
    return null;
  }
  const flash = (state as { flash?: unknown }).flash;
  return flash === "created" || flash === "updated" ? flash : null;
}

export default function AdminDoctorsPage() {
  const location = useLocation();
  const [doctors, setDoctors] = useState<AdminDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCanRetry, setErrorCanRetry] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [flash, setFlash] = useState<DoctorFlash | null>(() =>
    readFlash(location.state),
  );
  const [deleteTarget, setDeleteTarget] = useState<AdminDoctor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setError(null);
    setErrorCanRetry(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const items = await fetchAllAdminDoctors();
        if (active) {
          setDoctors(items);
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
  }, [reloadKey]);

  const filteredDoctors = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return doctors;
    }
    return doctors.filter((doctor) =>
      [
        doctor.nameAr,
        doctor.titleAr,
        doctor.specialty.nameAr,
        doctor.area.nameAr,
        doctor.clinicName,
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [doctors, search]);

  const totalPages = Math.max(1, Math.ceil(filteredDoctors.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const visibleDoctors = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredDoctors.slice(start, start + PAGE_SIZE);
  }, [currentPage, filteredDoctors]);

  const alertMessage =
    deleteSuccess ??
    (flash === "created"
      ? ar.admin.doctors.createdSuccess
      : flash === "updated"
        ? ar.admin.doctors.updatedSuccess
        : null);

  function clearAlert() {
    setDeleteSuccess(null);
    setFlash(null);
  }

  function openDeleteDialog(doctor: AdminDoctor) {
    setDeleteSuccess(null);
    setDeleteError(null);
    setDeleteTarget(doctor);
  }

  function closeDeleteDialog() {
    if (deleting) {
      return;
    }
    setDeleteTarget(null);
    setDeleteError(null);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }

    setDeleting(true);
    setDeleteError(null);

    try {
      const response = await deleteAdminDoctor(deleteTarget.id);
      setDoctors((prev) =>
        prev.map((doctor) =>
          doctor.id === deleteTarget.id ? response.doctor : doctor,
        ),
      );
      setDeleteTarget(null);
      setDeleteSuccess(ar.admin.doctors.deleteSuccess);
    } catch (err) {
      if (isApiError(err)) {
        setDeleteError(
          err.code === "HAS_FUTURE_APPOINTMENTS"
            ? ar.admin.doctors.hasFutureAppointments
            : err.message,
        );
      } else {
        setDeleteError(ar.errors.generic);
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="container py-4 py-md-5">
      <AdminPageHeader
        title={ar.admin.doctors.title}
        subtitle={ar.admin.doctors.subtitle}
        actions={
          <Link to="/admin/doctors/new" className="cf-btn cf-btn--primary">
            {ar.admin.doctors.addDoctor}
          </Link>
        }
      />

      {alertMessage ? (
        <Alert variant="success" className="mb-3" onClose={clearAlert}>
          {alertMessage}
        </Alert>
      ) : null}

      {loading ? (
        <Card padding="lg">
          <Spinner />
        </Card>
      ) : error ? (
        <ErrorState
          title={ar.admin.doctors.loadErrorTitle}
          message={error}
          onRetry={errorCanRetry ? retryLoad : undefined}
        />
      ) : doctors.length === 0 ? (
        <EmptyState
          title={ar.admin.doctors.emptyTitle}
          description={ar.admin.doctors.emptyDescription}
          action={
            <Link to="/admin/doctors/new" className="cf-btn cf-btn--primary">
              {ar.admin.doctors.addDoctor}
            </Link>
          }
        />
      ) : (
        <Card padding="md">
          <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3 mb-3">
            <div className="cf-search-field">
              <label htmlFor="admin-doctor-search" className="cf-form-label">
                {ar.admin.doctors.searchLabel}
              </label>
              <input
                id="admin-doctor-search"
                type="search"
                className="form-control"
                placeholder={ar.admin.doctors.searchPlaceholder}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <span className="small text-body-secondary">
              {ar.admin.doctors.resultsPrefix} {filteredDoctors.length}{" "}
              {ar.admin.doctors.resultsSuffix}
            </span>
          </div>

          {filteredDoctors.length === 0 ? (
            <EmptyState
              title={ar.admin.doctors.noMatchesTitle}
              description={ar.admin.doctors.noMatchesDescription}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                >
                  {ar.admin.doctors.clearSearch}
                </Button>
              }
            />
          ) : (
            <>
              <div className="cf-table-wrap">
                <table className="table align-middle mb-0 cf-table">
                  <thead>
                    <tr>
                      <th scope="col">{ar.admin.doctors.doctorColumn}</th>
                      <th scope="col">{ar.admin.doctors.specialtyColumn}</th>
                      <th scope="col">{ar.admin.doctors.areaColumn}</th>
                      <th scope="col">{ar.admin.doctors.feeColumn}</th>
                      <th scope="col">{ar.admin.doctors.statusColumn}</th>
                      <th scope="col">{ar.admin.doctors.actionsColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDoctors.map((doctor) => (
                      <tr key={doctor.id}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <Avatar name={doctor.nameAr} size="sm" />
                            <div>
                              <div className="fw-semibold">{doctor.nameAr}</div>
                              <div className="small text-body-secondary">
                                {doctor.titleAr}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>{doctor.specialty.nameAr}</td>
                        <td>{doctor.area.nameAr}</td>
                        <td className="text-nowrap">
                          {doctor.consultationFee} {ar.admin.doctors.currency}
                        </td>
                        <td>
                          <StatusPill
                            label={
                              doctor.isActive
                                ? ar.admin.doctors.activeBadge
                                : ar.admin.doctors.inactiveBadge
                            }
                            tone={doctor.isActive ? "success" : "neutral"}
                          />
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-2">
                            <Link
                              to={`/admin/doctors/${doctor.id}/edit`}
                              state={{ doctor }}
                              className="cf-btn cf-btn--outline cf-btn--sm"
                              aria-label={`${ar.admin.doctors.editAction} ${doctor.nameAr}`}
                            >
                              {ar.admin.doctors.editAction}
                            </Link>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-danger"
                              aria-label={`${ar.admin.doctors.deleteAction} ${doctor.nameAr}`}
                              onClick={() => openDeleteDialog(doctor)}
                            >
                              {ar.admin.doctors.deleteAction}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3">
                <Pagination
                  page={currentPage}
                  pageSize={PAGE_SIZE}
                  total={filteredDoctors.length}
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={ar.admin.doctors.deleteConfirmTitle}
        message={ar.admin.doctors.deleteConfirmMessage}
        confirmLabel={ar.admin.doctors.deleteConfirmYes}
        cancelLabel={ar.admin.doctors.deleteConfirmNo}
        busy={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={closeDeleteDialog}
      />
    </div>
  );
}
