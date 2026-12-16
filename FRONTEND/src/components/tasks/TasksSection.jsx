import { useEffect, useState } from "react";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/api/constants";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { PageLoader } from "@/components/ui/spinner";
import { useDebounce } from "@/hooks/useDebounce";
import { useTasks } from "@/hooks/useTasks";
import { PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/lib/format";
import { TaskFormModal } from "./TaskFormModal";
import { TaskList } from "./TaskList";

const PAGE_SIZE = 10;

export function TasksSection({ project }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [assignee, setAssignee] = useState("");
  const [creating, setCreating] = useState(false);

  const debouncedSearch = useDebounce(search.trim());
  const filters = {
    page,
    page_size: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
    priority: priority || undefined,
    assignee_id: assignee ? Number(assignee) : undefined,
  };
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useTasks(project.id, filters);

  const hasFilters = Boolean(debouncedSearch || status || priority || assignee);

  // If the last item on the last page was removed, step back to a page that exists
  useEffect(() => {
    if (data && data.items.length === 0 && page > 1) {
      setPage(Math.max(1, data.meta.total_pages));
    }
  }, [data, page]);

  const onFilter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setPriority("");
    setAssignee("");
    setPage(1);
  };

  let content;
  if (isLoading) {
    content = <PageLoader label="Loading tasks…" />;
  } else if (isError) {
    content = <ErrorState error={error} onRetry={refetch} />;
  } else if (data.items.length === 0) {
    content = hasFilters ? (
      <EmptyState
        icon="🔍"
        title="No matching tasks"
        description="Try changing or clearing your filters."
        action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
      />
    ) : (
      <EmptyState
        icon="✅"
        title="No tasks yet"
        description="Add the first task to get this project moving."
        action={<Button onClick={() => setCreating(true)}>New task</Button>}
      />
    );
  } else {
    content = (
      <div className="space-y-4">
        <TaskList tasks={data.items} project={project} dimmed={isPlaceholderData} />
        <Pagination meta={data.meta} onPageChange={setPage} disabled={isPlaceholderData} />
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Tasks</h2>
        <Button onClick={() => setCreating(true)}>New task</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Input
          type="search"
          placeholder="Search tasks…"
          aria-label="Search tasks"
          value={search}
          onChange={onFilter(setSearch)}
        />
        <Select aria-label="Filter by status" value={status} onChange={onFilter(setStatus)}>
          <option value="">All statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>{TASK_STATUS_LABELS[s]}</option>
          ))}
        </Select>
        <Select aria-label="Filter by priority" value={priority} onChange={onFilter(setPriority)}>
          <option value="">All priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
          ))}
        </Select>
        <Select aria-label="Filter by assignee" value={assignee} onChange={onFilter(setAssignee)}>
          <option value="">All assignees</option>
          {project.members.map((m) => (
            <option key={m.user_id} value={m.user_id}>{m.full_name}</option>
          ))}
        </Select>
      </div>

      {content}

      <TaskFormModal
        open={creating}
        onClose={() => setCreating(false)}
        projectId={project.id}
        members={project.members}
      />
    </section>
  );
}