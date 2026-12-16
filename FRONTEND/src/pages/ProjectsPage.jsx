import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { PageLoader } from "@/components/ui/spinner";
import { useDebounce } from "@/hooks/useDebounce";
import { useProjects } from "@/hooks/useProjects";
import { cn } from "@/lib/cn";
import { PROJECT_STATUS_LABELS } from "@/lib/format";
import { PROJECT_STATUSES } from "@/api/constants";

const PAGE_SIZE = 9;

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [creating, setCreating] = useState(false);

  const debouncedSearch = useDebounce(search.trim());
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useProjects({
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });

  const hasFilters = Boolean(debouncedSearch || status);

  // If the last item of the last page was removed, step back to a page that exists
  useEffect(() => {
    if (data && data.items.length === 0 && page > 1) {
      setPage(Math.max(1, data.meta.total_pages));
    }
  }, [data, page]);

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setPage(1);
  };

  let content;
  if (isLoading) {
    content = <PageLoader label="Loading projects…" />;
  } else if (isError) {
    content = <ErrorState error={error} onRetry={refetch} />;
  } else if (data.items.length === 0) {
    content = hasFilters ? (
      <EmptyState
        icon="🔍"
        title="No matching projects"
        description="Try a different search term or status."
        action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
      />
    ) : (
      <EmptyState
        icon="📁"
        title="No projects yet"
        description="Create your first project to start tracking tasks with your team."
        action={<Button onClick={() => setCreating(true)}>New project</Button>}
      />
    );
  } else {
    content = (
      <div className="space-y-6">
        <div
          className={cn(
            "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 transition-opacity",
            isPlaceholderData && "opacity-60"
          )}
        >
          {data.items.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isPlaceholderData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Projects</h1>
        <Button onClick={() => setCreating(true)}>New project</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <Input
          type="search"
          placeholder="Search projects by name…"
          aria-label="Search projects"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PROJECT_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>

      {content}

      <ProjectFormModal
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(project) => navigate(`/projects/${project.id}`)}
      />
    </div>
  );
}