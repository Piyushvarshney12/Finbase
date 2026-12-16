import { getErrorMessage } from "@/api/client";
import { TASK_STATUSES } from "@/api/constants";
import { StatusBadge } from "@/components/ui/Badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { useUpdateTask } from "@/hooks/useTasks";
import { TASK_STATUS_LABELS } from "@/lib/format";

export function StatusSelect({ projectId, task }) {
  const { user } = useAuth();
  const toast = useToast();
  const update = useUpdateTask(projectId);

  const canEdit = user?.id === task.created_by_id || user?.id === task.assignee_id;
  if (!canEdit) return <StatusBadge status={task.status} />;

  return (
    <select
      aria-label={`Status of ${task.title}`}
      value={task.status}
      disabled={update.isPending}
      onChange={(event) =>
        update.mutate(
          { taskId: task.id, changes: { status: event.target.value } },
          // e.g. 422 "A task must have an assignee before it can be completed"
          { onError: (error) => toast.error(getErrorMessage(error)) }
        )
      }
      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:opacity-60"
    >
      {TASK_STATUSES.map((s) => (
        <option key={s} value={s}>
          {TASK_STATUS_LABELS[s]}
        </option>
      ))}
    </select>
  );
}