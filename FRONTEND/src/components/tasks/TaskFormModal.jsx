import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ApiError, getErrorMessage } from "@/api/client";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/api/constants";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useCreateTask, useUpdateTask } from "@/hooks/useTasks";
import { useToast } from "@/hooks/useToast";
import { PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/lib/format";
import { taskSchema } from "@/lib/schemas";

export function TaskFormModal({ open, onClose, projectId, members, task = null, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title={task ? "Edit task" : "New task"}>
      <TaskFormBody
        projectId={projectId}
        members={members}
        task={task}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Modal>
  );
}

function TaskFormBody({ projectId, members, task, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(task);
  const create = useCreateTask(projectId);
  const update = useUpdateTask(projectId);
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      priority: task?.priority ?? "medium",
      status: task?.status ?? "todo",
      assignee_id: task?.assignee_id ? String(task.assignee_id) : "",
      due_date: task?.due_date ?? "",
    },
  });

  const onSubmit = async (values) => {
    setFormError(null);
    const next = {
      title: values.title,
      description: values.description?.trim() || null,
      priority: values.priority,
      assignee_id: values.assignee_id ? Number(values.assignee_id) : null,
      due_date: values.due_date || null,
    };

    try {
      let saved;
      if (isEdit) {
        // PATCH only what changed. null clears the assignee or due date.
        const changes = {};
        if (next.title !== task.title) changes.title = next.title;
        if (next.description !== (task.description ?? null)) changes.description = next.description;
        if (next.priority !== task.priority) changes.priority = next.priority;
        if (values.status !== task.status) changes.status = values.status;
        if (next.assignee_id !== task.assignee_id) changes.assignee_id = next.assignee_id;
        if (next.due_date !== (task.due_date ?? null)) changes.due_date = next.due_date;

        if (Object.keys(changes).length === 0) {
          onClose();
          return;
        }
        saved = await update.mutateAsync({ taskId: task.id, changes });
        toast.success("Task updated");
      } else {
        saved = await create.mutateAsync(next);
        toast.success("Task created");
      }
      onClose();
      onSaved?.(saved);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        for (const [name, message] of Object.entries(error.fieldErrors)) {
          setError(name, { message });
        }
      } else {
        // 403 (not creator/assignee) and 422 (assignee not a member, completion rules)
        setFormError(getErrorMessage(error));
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormError message={formError} />
      <Input label="Title" required autoFocus error={errors.title?.message} {...register("title")} />
      <Textarea label="Description" error={errors.description?.message} {...register("description")} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Priority" error={errors.priority?.message} {...register("priority")}>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </Select>

        {isEdit && (
          <Select label="Status" error={errors.status?.message} {...register("status")}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        )}

        <Select label="Assignee" error={errors.assignee_id?.message} {...register("assignee_id")}>
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {m.full_name}
            </option>
          ))}
        </Select>

        <Input label="Due date" type="date" error={errors.due_date?.message} {...register("due_date")} />
      </div>

      {isEdit && (
        <p className="text-xs text-slate-500">
          To mark a task Completed it needs an assignee, a description and a due date.
        </p>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {isEdit ? "Save changes" : "Create task"}
        </Button>
      </div>
    </form>
  );
}