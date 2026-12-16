import { cn } from "./cn";

const BASE =
  "block w-full rounded-lg border px-3 py-2 text-sm shadow-sm transition placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500";

export function fieldClasses(hasError, extra) {
  return cn(
    BASE,
    hasError
      ? "border-red-400 focus:border-red-500 focus:ring-red-200"
      : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200",
    extra
  );
}