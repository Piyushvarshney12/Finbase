import { Link } from "react-router-dom";
import { PriorityBadge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { formatDate, isOverdue } from "@/lib/format";
import { StatusSelect } from "./StatusSelect";

export function TaskList({ tasks, project, dimmed = false }) {
  const nameById = new Map(project.members.map((m) => [m.user_id, m.full_name]));

  return (
    <ul
      className={cn(
        "divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm transition-opacity",
        dimmed && "opacity-60"
      )}
    >
      {tasks.map((task) => {
        const overdue = isOverdue(task.due_date, task.status);
        return (
          <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <Link
                to={`/projects/${project.id}/tasks/${task.id}`}
                className={cn(
                  "block truncate text-sm font-medium hover:text-indigo-600 hover:underline",
                  task.status === "completed" ? "text-slate-400 line-through" : "text-slate-900"
                )}
              >
                {task.title}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <PriorityBadge priority={task.priority} />
                <span>
                  {task.assignee_id
                    ? (nameById.get(task.assignee_id) ?? "Former member")
                    : "Unassigned"}
                </span>
                {task.due_date && (
                  <span className={overdue ? "font-medium text-red-600" : undefined}>
                    {overdue ? "Overdue · " : "Due "}
                    {formatDate(task.due_date)}
                  </span>
                )}
              </div>
            </div>
            <StatusSelect projectId={project.id} task={task} />
          </li>
        );
      })}
    </ul>
  );
}