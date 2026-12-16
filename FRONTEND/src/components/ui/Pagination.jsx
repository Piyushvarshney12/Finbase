import { cn } from "@/lib/cn";

/** 1 … 4 5 6 … 20 : always the first, last and current ±1 pages. */
function pageWindow(current, last) {
  const wanted = [...new Set([1, last, current - 1, current, current + 1])]
    .filter((p) => p >= 1 && p <= last)
    .sort((a, b) => a - b);

  const items = [];
  wanted.forEach((p, i) => {
    if (i > 0 && p - wanted[i - 1] > 1) items.push(`gap-${p}`);
    items.push(p);
  });
  return items;
}

const BTN =
  "min-w-9 rounded-md border px-2.5 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-50";

export function Pagination({ meta, onPageChange, disabled = false }) {
  if (!meta || meta.total_pages <= 1) return null;

  const { page, page_size, total, total_pages } = meta;
  const from = (page - 1) * page_size + 1;
  const to = Math.min(page * page_size, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center justify-between gap-3 sm:flex-row"
    >
      <p className="text-sm text-slate-600">
        Showing <span className="font-medium">{from}</span>–<span className="font-medium">{to}</span>{" "}
        of <span className="font-medium">{total}</span>
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          className={cn(BTN, "border-slate-300 bg-white hover:bg-slate-50")}
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
        >
          Previous
        </button>

        {pageWindow(page, total_pages).map((item) =>
          typeof item === "number" ? (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              disabled={disabled}
              aria-current={item === page ? "page" : undefined}
              className={cn(
                BTN,
                item === page
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-300 bg-white hover:bg-slate-50"
              )}
            >
              {item}
            </button>
          ) : (
            <span key={item} className="px-1 text-slate-400" aria-hidden="true">
              …
            </span>
          )
        )}

        <button
          type="button"
          className={cn(BTN, "border-slate-300 bg-white hover:bg-slate-50")}
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= total_pages}
        >
          Next
        </button>
      </div>
    </nav>
  );
}