import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary: "bg-indigo-600 text-white shadow-sm hover:bg-indigo-700",
  secondary: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
};

/** A router <Link> that looks like a Button. */
export function ButtonLink({ variant = "primary", className, ...props }) {
  return (
    <Link
      className={cn(
        "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition",
        VARIANTS[variant],
        className
      )}
      {...props}
    />
  );
}