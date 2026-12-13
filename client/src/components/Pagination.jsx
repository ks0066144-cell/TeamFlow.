import { ChevronLeft, ChevronRight } from "lucide-react";

const getVisiblePages = (page, pages) => {
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  return Array.from(
    { length: Math.min(5, pages) },
    (_, index) => start + index,
  );
};

export default function Pagination({
  pagination,
  onPageChange,
  disabled = false,
}) {
  if (!pagination || pagination.total === 0) {
    return null;
  }

  const { page, limit, total, pages } = pagination;
  const firstItem = (page - 1) * limit + 1;
  const lastItem = Math.min(page * limit, total);
  const visiblePages = getVisiblePages(page, pages);

  return (
    <nav className="pagination" aria-label="Pagination">
      <p className="pagination-summary">
        Showing <strong>{firstItem}–{lastItem}</strong> of{" "}
        <strong>{total}</strong>
      </p>

      <div className="pagination-controls">
        <button
          type="button"
          className="pagination-step"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>

        {visiblePages.map((pageNumber) => (
          <button
            type="button"
            key={pageNumber}
            className={`pagination-page ${
              pageNumber === page ? "is-active" : ""
            }`}
            onClick={() => onPageChange(pageNumber)}
            disabled={disabled || pageNumber === page}
            aria-label={`Page ${pageNumber}`}
            aria-current={pageNumber === page ? "page" : undefined}
          >
            {pageNumber}
          </button>
        ))}

        <button
          type="button"
          className="pagination-step"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= pages}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
