import { useState, type FormEvent } from "react";
import {
  createStaffUser,
  deleteStaffUser,
  listStaffUsers,
  resetStaffPassword,
  setStaffActive,
} from "../api/adminApi";
import type { StaffUserDto } from "../api/types";
import { AdminPageHeader } from "../components/AdminPageHeader";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormField } from "../components/FormField";
import { Spinner } from "../components/Spinner";
import { ar } from "../content/ar";
import { useAsyncQuery } from "../hooks/useAsyncQuery";

export default function AdminStaffPage() {
  const { data, loading, error, retry } = useAsyncQuery(
    "admin-staff",
    listStaffUsers,
  );
  const [items, setItems] = useState<Record<string, StaffUserDto>>({});
  const [deletedIds, setDeletedIds] = useState<Record<string, boolean>>({});
  const [deleteTarget, setDeleteTarget] = useState<StaffUserDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const staff = (data ?? [])
    .filter((s) => !deletedIds[s.id])
    .map((s) => items[s.id] ?? s);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setNotice(null);
    try {
      const created = await createStaffUser({ name, email, password });
      setItems((prev) => ({ ...prev, [created.id]: created }));
      setNotice(`${ar.admin.staffCreateSuccess} ${password}`);
      setName("");
      setEmail("");
      setPassword("");
      retry();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const onReset = async (id: string) => {
    const next = window.prompt(ar.admin.staffPasswordLabel);
    if (!next) return;
    setFormError(null);
    setNotice(null);
    try {
      const updated = await resetStaffPassword(id, next);
      setItems((prev) => ({ ...prev, [id]: updated }));
      setNotice(`${ar.admin.staffResetSuccess} ${next}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    }
  };

  const onDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const deleted = await deleteStaffUser(deleteTarget.id);
      setDeletedIds((prev) => ({ ...prev, [deleted.id]: true }));
      setNotice(ar.admin.staffDeleteSuccess);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    } finally {
      setDeleting(false);
    }
  };

  const onToggle = async (user: StaffUserDto) => {
    setFormError(null);
    setNotice(null);
    try {
      const updated = await setStaffActive(user.id, !user.isActive);
      setItems((prev) => ({ ...prev, [user.id]: updated }));
      setNotice(
        user.isActive
          ? ar.admin.staffDisableSuccess
          : ar.admin.staffEnableSuccess,
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : ar.common.unexpectedError,
      );
    }
  };

  return (
    <div>
      <AdminPageHeader
        title={ar.admin.staffPageTitle}
        subtitle={ar.admin.staffPageSubtitle}
      />
      <div className="container px-0 d-flex flex-column gap-4">
        {notice && <Alert variant="success">{notice}</Alert>}
        {formError && <Alert variant="danger">{formError}</Alert>}
        <Card>
          <h2 className="h5 fw-bold mb-3">{ar.admin.staffCreateTitle}</h2>
          <form className="row g-3" onSubmit={(e) => void onCreate(e)}>
            <div className="col-12 col-md-4">
              <FormField id="staff-name" label={ar.admin.staffNameLabel}>
                {({ id }) => (
                  <input
                    id={id}
                    className="form-control cf-form-control"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                )}
              </FormField>
            </div>
            <div className="col-12 col-md-4">
              <FormField id="staff-email" label={ar.admin.staffEmailLabel}>
                {({ id }) => (
                  <input
                    id={id}
                    type="email"
                    className="form-control cf-form-control"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                )}
              </FormField>
            </div>
            <div className="col-12 col-md-4">
              <FormField
                id="staff-password"
                label={ar.admin.staffPasswordLabel}
              >
                {({ id }) => (
                  <input
                    id={id}
                    type="text"
                    className="form-control cf-form-control"
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                  />
                )}
              </FormField>
            </div>
            <div className="col-12">
              <Button type="submit" disabled={submitting}>
                {ar.admin.staffCreateButton}
              </Button>
            </div>
          </form>
        </Card>

        {loading && <Spinner label={ar.common.loading} />}
        {!loading && error && (
          <ErrorState
            title={ar.admin.staffLoadError}
            message={error.message}
            onRetry={retry}
          />
        )}
        {!loading && !error && staff.length === 0 && (
          <EmptyState
            title={ar.admin.staffEmptyTitle}
            description={ar.admin.staffEmptyBody}
          />
        )}
        {!loading && !error && staff.length > 0 && (
          <Card className="p-0">
            <div className="table-responsive">
              <table className="table align-middle mb-0 cf-admin-table">
                <thead>
                  <tr>
                    <th>{ar.admin.staffNameLabel}</th>
                    <th>{ar.admin.staffEmailLabel}</th>
                    <th>{ar.admin.tableStatus}</th>
                    <th>{ar.admin.tableActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((user) => (
                    <tr key={user.id}>
                      <td
                        data-label={ar.admin.staffNameLabel}
                        className="fw-semibold"
                      >
                        {user.name}
                      </td>
                      <td data-label={ar.admin.staffEmailLabel} dir="ltr">
                        {user.email}
                      </td>
                      <td data-label={ar.admin.tableStatus}>
                        <span
                          className={`cf-badge ${user.isActive ? "cf-badge-success" : "cf-badge-neutral"}`}
                        >
                          {user.isActive
                            ? ar.admin.staffActiveBadge
                            : ar.admin.staffDisabledBadge}
                        </span>
                      </td>
                      <td data-label={ar.admin.tableActions}>
                        <div className="d-flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void onReset(user.id)}
                          >
                            {ar.admin.staffResetPasswordButton}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void onToggle(user)}
                          >
                            {user.isActive
                              ? ar.admin.staffDisableButton
                              : ar.admin.staffEnableButton}
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(user);
                            }}
                          >
                            {ar.admin.staffDeleteButton}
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

      <ConfirmDialog
        open={deleteTarget !== null}
        title={ar.admin.staffDeleteDialogTitle}
        description={ar.admin.staffDeleteDialogBody}
        confirmLabel={ar.admin.staffDeleteDialogConfirm}
        cancelLabel={ar.admin.staffDeleteDialogClose}
        loading={deleting}
        error={deleteError}
        onConfirm={() => void onDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
