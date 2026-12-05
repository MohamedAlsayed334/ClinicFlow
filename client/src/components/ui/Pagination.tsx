import { ar } from "../../content/ar";

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
  className?: string;
}

function getVisiblePages(current: number, totalPages: number): number[] {
  const start = Math.max(1, current - 2);
  const end = Math.min(totalPages, current + 2);
  const pages: number[] = [];
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  return pages;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  className = "",
}: PaginationProps) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) {
    return null;
  }

  const pages = getVisiblePages(page, totalPages);
  const classes = ["cf-pagination", className].filter(Boolean).join(" ");

  return (
    <nav className={classes} aria-label={ar.common.paginationLabel}>
      <button
        type="button"
        className="cf-page-btn"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        {ar.common.previous}
      </button>

      {pages.map((pageNumber) => {
        const isCurrent = pageNumber === page;
        return (
          <button
            key={pageNumber}
            type="button"
            className={
              isCurrent ? "cf-page-btn cf-page-btn--active" : "cf-page-btn"
            }
            aria-label={`${ar.common.pageLabel} ${pageNumber}`}
            aria-current={isCurrent ? "page" : undefined}
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </button>
        );
      })}

      <button
        type="button"
        className="cf-page-btn"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        {ar.common.next}
      </button>
    </nav>
  );
}
