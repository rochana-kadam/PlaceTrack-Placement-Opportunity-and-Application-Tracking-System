import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

export default function PaginationBar({
  total,
  page,
  pageSize,
  totalPages,
  itemLabel = "items",
  rowsOptions = [5, 10, 25],
  onPageChange,
  onPageSizeChange,
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  const buildPageNumbers = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = [1];
    if (page > 3) pages.push("...");
    for (let p = Math.max(2, page - 1); p <= Math.min(totalPages - 1, page + 1); p += 1) {
      pages.push(p);
    }
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 bg-white px-[20px] py-[14px] text-[12px] text-[#64748b]">
      <div className="flex items-center gap-6">
        <span>
          Showing <strong className="font-medium text-[#172d4b]">{start}–{end}</strong> of{" "}
          <strong className="font-medium text-[#172d4b]">{total}</strong> {itemLabel}
        </span>
        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span>Rows per page</span>
            <div className="relative">
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="h-[36px] w-[64px] appearance-none rounded-[6px] border border-[#dce5f0] bg-white pl-[11px] pr-[26px] text-[12px] text-[#172d4b] focus:border-[#315e91] focus:outline-none"
              >
                {rowsOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-[8px] top-[10px] h-[16px] w-[16px] text-[#64748b]" />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4">
        <span>
          Page {page} of {totalPages}
        </span>
        <div className="flex items-center gap-[8px]">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex h-[36px] items-center gap-1 rounded-[6px] border border-[#dce5f0] bg-white px-3 text-[12px] text-[#64748b] transition-colors hover:bg-[#f7f9fc] disabled:opacity-45"
          >
            <ChevronLeft className="h-[14px] w-[14px]" />
            <span>Previous</span>
          </button>
          {buildPageNumbers().map((entry, idx) =>
            entry === "..." ? (
              <span key={`ellipsis-${idx}`} className="px-1 text-[#64748b]">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                className={`h-[36px] w-[36px] rounded-[6px] text-[12px] transition-colors ${
                  entry === page
                    ? "bg-[#315e91] font-medium text-white shadow-sm"
                    : "border border-[#dce5f0] bg-white text-[#64748b] hover:bg-[#f7f9fc]"
                }`}
              >
                {entry}
              </button>
            )
          )}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex h-[36px] items-center gap-1 rounded-[6px] border border-[#dce5f0] bg-white px-3 text-[12px] text-[#64748b] transition-colors hover:bg-[#f7f9fc] disabled:opacity-45"
          >
            <span>Next</span>
            <ChevronRight className="h-[14px] w-[14px]" />
          </button>
        </div>
      </div>
    </div>
  );
}
