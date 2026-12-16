import { useState } from "react";
import { ApiError } from "@/api/client";
import { Badge, PriorityBadge, ProjectStatusBadge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { FormError } from "@/components/ui/FormError";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { PageLoader } from "@/components/ui/spinner";
import { useToast } from "@/hooks/useToast";
import { formatDate, formatDateTime } from "@/lib/format";

export default function App() {
  const toast = useToast();
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [page, setPage] = useState(3);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => toast.success("Saved!")}>Success toast</Button>
        <Button variant="secondary" onClick={() => toast.error("Something failed")}>Error toast</Button>
        <Button variant="danger" onClick={() => setConfirm(true)}>Confirm dialog</Button>
        <Button variant="ghost" onClick={() => setModal(true)}>Modal with form</Button>
        <Button loading>Saving</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <StatusBadge status="todo" /><StatusBadge status="in_progress" /><StatusBadge status="completed" />
        <PriorityBadge priority="low" /><PriorityBadge priority="medium" /><PriorityBadge priority="high" />
        <ProjectStatusBadge status="active" /><Badge tone="indigo">Custom</Badge>
      </div>

      <p className="text-sm">
        {formatDate("2027-01-31")} · {formatDate(null)} · {formatDateTime("2026-12-16T10:00:00")}
      </p>

      <Input label="Title" required placeholder="Task title" hint="Keep it short" />
      <Input label="Email" error="Enter a valid email address" defaultValue="nope" />
      <Textarea label="Description" rows={2} />
      <Select label="Status" defaultValue="todo">
        <option value="todo">Todo</option>
        <option value="completed">Completed</option>
      </Select>
      <FormError message="Invalid email or password" />

      <Pagination meta={{ page, page_size: 10, total: 87, total_pages: 9 }} onPageChange={setPage} />

      <EmptyState title="No projects yet" description="Create your first project to get started."
        action={<Button>New project</Button>} />
      <ErrorState error={new ApiError(0, "network_error", "Cannot reach the server.")} onRetry={() => toast.info("Retrying…")} />
      <ErrorState error={new ApiError(403, "forbidden", "Only the project owner can update this project")} />
      <PageLoader label="Loading projects…" />

      <Modal open={modal} onClose={() => setModal(false)} title="New project"
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Cancel</Button><Button>Create</Button></>}>
        <Input label="Name" required autoFocus />
      </Modal>
      <ConfirmDialog open={confirm} title="Delete project?" message="This permanently deletes the project and all its tasks."
        confirmLabel="Delete" onConfirm={() => { setConfirm(false); toast.success("Deleted"); }} onCancel={() => setConfirm(false)} />
    </div>
  );
}