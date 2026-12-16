import { Link } from "react-router-dom";
import { Badge, ProjectStatusBadge } from "@/components/ui/Badge";
import { useAuth } from "@/hooks/useAuth";
import { formatDate } from "@/lib/format";

export function ProjectCard({ project }) {
  const { user } = useAuth();

  return (
    <Link
      to={`/projects/${project.id}`}
      className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-1 text-base font-semibold text-slate-900">{project.name}</h3>
        <ProjectStatusBadge status={project.status} />
      </div>

      <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-500">
        {project.description || "No description"}
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>
          {project.member_count} {project.member_count === 1 ? "member" : "members"} ·{" "}
          {project.task_count} {project.task_count === 1 ? "task" : "tasks"}
        </span>
        <span className="flex items-center gap-2">
          {project.owner_id === user?.id && <Badge tone="indigo">Owner</Badge>}
          {formatDate(project.updated_at)}
        </span>
      </div>
    </Link>
  );
}