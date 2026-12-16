import { cn } from "@/lib/cn";

const SIZES = { sm: "h-4 w-4", md: "h-6 w-6", lg: "h-10 w-10" };

export function Spinner({ size = "md", className }) {
  return (
    <svg
      role="status"
      aria-label="Loading"
      className={cn("animate-spin", SIZES[size], className)}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

/** Centered loading indicator for whole pages or sections. */
export function PageLoader({ label = "Loading…" }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
      <Spinner size="lg" className="text-indigo-600" />
      <p className="text-sm">{label}</p>
    </div>
  );
}