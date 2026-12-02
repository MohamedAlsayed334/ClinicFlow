import { useEffect } from "react";
import { Alert } from "./Alert";
import { Button } from "./Button";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  loading = false,
  error = null,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, loading, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="cf-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onClose();
        }
      }}
    >
      <div
        className="cf-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cf-confirm-dialog-title"
        aria-describedby="cf-confirm-dialog-desc"
      >
        <h2 id="cf-confirm-dialog-title" className="h5 fw-bold mb-2">
          {title}
        </h2>
        <p id="cf-confirm-dialog-desc" className="text-secondary mb-3">
          {description}
        </p>
        {error && (
          <Alert variant="danger" className="mb-3">
            {error}
          </Alert>
        )}
        <div className="d-flex flex-wrap justify-content-end gap-2">
          <Button
            variant="outline"
            type="button"
            disabled={loading}
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          <button
            type="button"
            className="btn cf-btn-danger"
            disabled={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
