import { ar } from "../content/ar";
import { Button } from "./Button";

interface PaginationProps {
  page: number;
  total: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({
  page,
  total,
  pageSize,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={ar.common.paginationLabel}
      className="d-flex flex-wrap align-items-center justify-content-center gap-3 mt-4"
    >
      <Button
        variant="outline"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        {ar.common.previous}
      </Button>
      <span className="fw-semibold text-secondary">
        {`${ar.common.pageLabel} ${page} ${ar.common.ofLabel} ${totalPages}`}
      </span>
      <Button
        variant="outline"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        {ar.common.next}
      </Button>
    </nav>
  );
}
