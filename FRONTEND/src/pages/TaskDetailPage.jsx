import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, getErrorMessage } from "@/api/client";
import { PriorityBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageLoader } from "@/components/ui/Spinner";
import { StatusSelect } from "@/components/tasks/StatusSelect";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { useAuth } from "@/hooks/useAuth";
import { useProject } from "@/hooks/useProjects";
import { useDeleteTask, useTask } from "@/hooks/useTasks";
import { useToast } from "@/hooks/useToast";
import { formatDate, formatDateTime, isOverdue } from "@/lib/format";

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

function BackLink({ projectId }) {
  return (
    <Link to={`/projects/${projectId}`} className="text-sm font-medium text-indigo-600 hover:underline">
      ← Back to project
    </Link>
  );
}

export default function TaskDetailPage() {
  const params = useParams();
  const projectId = Number(params.projectId);
  const taskId = Number(params.taskId);
  const validIds = Number.isInteger(projectId) && projectId > 0 && Number.isInteger(taskId) && taskId > 0;

  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();

  const projectQuery = useProject(validIds ? projectId : NaN);
  const taskQuery = useTask(validIds ? projectId : NaN, validIds ? taskId : NaN);
  const deleteTask = useDeleteTask(projectId);

  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!validIds) {
    return <ErrorState error={new ApiError(404, "not_found", "Task not found")} />;
  }
  if (projectQuery.isLoading || taskQuery.isLoading) return <PageLoader label="Loading task…" />;

  // A project error (e.g. 404 for non-members) takes priority over a task error
  const failed = projectQuery.isError ? projectQuery : taskQuery.isError ? taskQuery : null;
  if (failed) {
    return (
      <div className="space-y-4">
        <Link to="/projects" className="text-sm font-medium text-indigo-600 hover:underline">
          ← All projects
        </Link>
        <ErrorState
          error={failed.error}
          onRetry={() => {
            projectQuery.refetch();
            taskQuery.refetch();
          }}
        />
      </div>
    );
  }

  const project = projectQuery.data;
  const task = taskQuery.data;
  const nameById = new Map(project.members.map((m) => [m.user_id, m.full_name]));
  const personName = (id) => (id ? (nameById.get(id) ?? "Former member") : null);

  // These mirror the backend policies for UI purposes. The API remains the real enforcer.
  const isOwner = project.owner_id === user?.id;
  const canEdit = user?.id === task.created_by_id || user?.id === task.assignee_id;
  const canDelete = isOwner && task.status === "todo";
  const overdue = isOverdue(task.due_date, task.status);

  const closeDelete = () => {
    setConfirmingDelete(false);
    deleteTask.reset();
  };

  const onDelete = async () => {
    try {
      await deleteTask.mutateAsync(task.id);
      toast.success("Task deleted");
      navigate(`/projects/${project.id}`, { replace: true });
    } catch {
      // The dialog displays deleteTask.error and stays open
    }
  };

  return (
    <div className="space-y-6">
      <BackLink projectId={project.id} />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-slate-500">{project.name}</p>
          <h1 className="text-2xl font-semibold text-slate-900">{task.title}</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
          )}
          {isOwner && (
            <Button
              variant="danger"
              onClick={() => setConfirmingDelete(true)}
              disabled={!canDelete}
              title={canDelete ? undefined : "Only tasks in Todo can be deleted"}
            >
              Delete
            </Button>
          )}
        </div>
      </header>

      {isOwner && !canDelete && (
        <p className="text-xs text-slate-500">Only tasks with status Todo can be deleted.</p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Description</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-slate-600">
            {task.description || "No description provided."}
          </p>
        </section>

        <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <dl className="space-y-4">
            <Detail label="Status">
              <StatusSelect projectId={project.id} task={task} />
            </Detail>
            <Detail label="Priority">
              <PriorityBadge priority={task.priority} />
            </Detail>
            <Detail label="Assignee">{personName(task.assignee_id) ?? "Unassigned"}</Detail>
            <Detail label="Due date">
              <span className={overdue ? "font-medium text-red-600" : undefined}>
                {task.due_date ? formatDate(task.due_date) : "No due date"}
                {overdue && " (overdue)"}
              </span>
            </Detail>
            <Detail label="Created by">{personName(task.created_by_id) ?? "Unknown"}</Detail>
            <Detail label="Created">{formatDateTime(task.created_at)}</Detail>
            <Detail label="Last updated">{formatDateTime(task.updated_at)}</Detail>
          </dl>
        </aside>
      </div>

      <TaskFormModal
        open={editing}
        onClose={() => setEditing(false)}
        projectId={project.id}
        members={project.members}
        task={task}
      />
      <ConfirmDialog
        open={confirmingDelete}
        title="Delete task?"
        message={`"${task.title}" will be permanently deleted.`}
        confirmLabel="Delete task"
        loading={deleteTask.isPending}
        error={deleteTask.error ? getErrorMessage(deleteTask.error) : null}
        onConfirm={onDelete}
        onCancel={closeDelete}
      />
    </div>
  );
}