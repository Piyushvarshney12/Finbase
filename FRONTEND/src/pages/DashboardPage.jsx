import { Link } from "react-router-dom";
import { ProjectStatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageLoader } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/useAuth";
import { useDashboardStats } from "@/hooks/useDashboard";
import { useProjects } from "@/hooks/useProjects";
import { formatDate } from "@/lib/format";

function StatCard({ label, value, tone = "text-slate-900" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function RecentProjects() {
  const { data, isLoading, isError } = useProjects({ page: 1, page_size: 5 });
  if (isLoading || isError || data.items.length === 0) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h2 className="font-semibold text-slate-900">Recently updated</h2>
        <Link to="/projects" className="text-sm font-medium text-indigo-600 hover:underline">
          View all
        </Link>
      </div>
      <ul className="divide-y divide-slate-100">
        {data.items.map((project) => (
          <li key={project.id}>
            <Link
              to={`/projects/${project.id}`}
              className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-900">{project.name}</span>
                <span className="text-xs text-slate-500">
                  {project.task_count} {project.task_count === 1 ? "task" : "tasks"} · updated{" "}
                  {formatDate(project.updated_at)}
                </span>
              </span>
              <ProjectStatusBadge status={project.status} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: stats, isLoading, isError, error, refetch } = useDashboardStats();

  let content;
  if (isLoading) {
    content = <PageLoader label="Loading dashboard…" />;
  } else if (isError) {
    content = <ErrorState error={error} onRetry={refetch} />;
  } else if (stats.total_projects === 0) {
    content = (
      <EmptyState
        icon="🚀"
        title="Welcome aboard"
        description="You're not a member of any project yet. Create one to start adding tasks."
        action={<ButtonLink to="/projects">Go to projects</ButtonLink>}
      />
    );
  } else {
    const percent = stats.total_tasks
      ? Math.round((stats.completed_tasks / stats.total_tasks) * 100)
      : 0;

    content = (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard label="Total projects" value={stats.total_projects} />
          <StatCard label="Active projects" value={stats.active_projects} tone="text-indigo-600" />
          <StatCard label="Total tasks" value={stats.total_tasks} />
          <StatCard label="Completed tasks" value={stats.completed_tasks} tone="text-green-600" />
          <StatCard label="Pending tasks" value={stats.pending_tasks} tone="text-amber-600" />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">Overall completion</span>
            <span className="text-slate-500">{percent}%</span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Overall task completion"
          >
            <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${percent}%` }} />
          </div>
        </div>

        <RecentProjects />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Hi, {user?.full_name?.split(" ")[0]} 👋</h1>
        <p className="text-sm text-slate-500">Here's where your projects stand.</p>
      </div>
      {content}
    </div>
  );
}