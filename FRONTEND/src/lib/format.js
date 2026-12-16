export const TASK_STATUS_LABELS = {
  todo: "Todo",
  in_progress: "In Progress",
  completed: "Completed",
};

export const PRIORITY_LABELS = { low: "Low", medium: "Medium", high: "High" };

export const PROJECT_STATUS_LABELS = { active: "Active", archived: "Archived" };

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const HAS_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/;

/**
 * Parses what the API sends.
 * - "2027-01-31" (due dates) becomes local midnight. new Date("2027-01-31") would
 *   parse as UTC and show the previous day in timezones behind UTC.
 * - "2026-12-16T10:00:00" (created_at) is naive UTC from MySQL with no "Z", and
 *   JavaScript would wrongly read it as local time, so we append the "Z".
 */
export function parseServerDate(value) {
  if (!value) return null;
  if (DATE_ONLY.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(HAS_TIMEZONE.test(value) ? value : `${value}Z`);
}

export function formatDate(value) {
  const date = parseServerDate(value);
  if (!date) return "—";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value) {
  const date = parseServerDate(value);
  if (!date) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** A task is overdue when it has a past due date and isn't completed. */
export function isOverdue(dueDate, status) {
  if (!dueDate || status === "completed") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parseServerDate(dueDate) < today;
}