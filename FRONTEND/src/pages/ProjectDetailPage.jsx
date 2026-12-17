import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, getErrorMessage } from "@/api/client";
import { Badge, ProjectStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageLoader } from "@/components/ui/Spinner";
import { MembersPanel } from "@/components/projects/MembersPanel";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import { TasksSection } from "@/components/tasks/TasksSection";
import { useAuth } from "@/hooks/useAuth";
import { useDeleteProject, useProject } from "@/hooks/useProjects";
import { useToast } from "@/hooks/useToast";
import { formatDate } from "@/lib/format";

function BackLink() {
  return (
    <Link to="/projects" className="text-sm font-medium text-indigo-600 hover:underline">
      ← All projects
    </Link>
  );
}

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const id = Number(projectId);
  const validId = Number.isInteger(id) && id > 0;

  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { data: project, isLoading, isError, error, refetch } = useProject(validId ? id : NaN);
  const deleteProject = useDeleteProject();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!validId) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorState error={new ApiError(404, "not_found", "Project not found")} />
      </div>
    );
  }
  if (isLoading) return <PageLoader label="Loading project…" />;
  if (isError) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );
  }

  const isOwner = project.owner_id === user?.id;

  const closeDelete = () => {
    setConfirmingDelete(false);
    deleteProject.reset();
  };

  const onDelete = async () => {
    try {
      await deleteProject.mutateAsync(project.id);
      toast.success("Project deleted");
      navigate("/projects", { replace: true });
    } catch {
      // The dialog displays deleteProject.error and stays open
    }
  };

  return (
    <div className="space-y-6">
      <BackLink />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{project.name}</h1>
            <ProjectStatusBadge status={project.status} />
            {isOwner && <Badge tone="indigo">Owner</Badge>}
          </div>
          <p className="max-w-2xl whitespace-pre-line text-sm text-slate-600">
            {project.description || "No description"}
          </p>
          <p className="text-xs text-slate-400">
            Created {formatDate(project.created_at)} · Updated {formatDate(project.updated_at)}
          </p>
        </div>

        {isOwner && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="danger" onClick={() => setConfirmingDelete(true)}>
              Delete
            </Button>
          </div>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TasksSection project={project} />
        </div>
        <aside>
          <MembersPanel project={project} isOwner={isOwner} />
        </aside>
      </div>

      <ProjectFormModal open={editing} onClose={() => setEditing(false)} project={project} />
      <ConfirmDialog
        open={confirmingDelete}
        title="Delete project?"
        message={`This permanently deletes "${project.name}" along with all of its tasks and memberships. This can't be undone.`}
        confirmLabel="Delete project"
        loading={deleteProject.isPending}
        error={deleteProject.error ? getErrorMessage(deleteProject.error) : null}
        onConfirm={onDelete}
        onCancel={closeDelete}
      />
    </div>
  );
}