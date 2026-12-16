import { PRIORITY_LABELS, PROJECT_STATUS_LABELS, TASK_STATUS_LABELS } from "@/lib/format";
import { cn } from "@/lib/cn";

const TONES = {
  gray: "bg-slate-100 text-slate-700 ring-slate-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  green: "bg-green-50 text-green-700 ring-green-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

export function Badge({ tone = "gray", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONES = { todo: "gray", in_progress: "blue", completed: "green" };
const PRIORITY_TONES = { low: "gray", medium: "amber", high: "red" };
const PROJECT_TONES = { active: "green", archived: "gray" };

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status]}>{TASK_STATUS_LABELS[status] ?? status}</Badge>;
}

export function PriorityBadge({ priority }) {
  return <Badge tone={PRIORITY_TONES[priority]}>{PRIORITY_LABELS[priority] ?? priority}</Badge>;
}

export function ProjectStatusBadge({ status }) {
  return <Badge tone={PROJECT_TONES[status]}>{PROJECT_STATUS_LABELS[status] ?? status}</Badge>;
}