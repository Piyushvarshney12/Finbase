import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ApiError, getErrorMessage } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useCreateProject, useUpdateProject } from "@/hooks/useProjects";
import { useToast } from "@/hooks/useToast";
import { PROJECT_STATUS_LABELS } from "@/lib/format";
import { projectSchema } from "@/lib/schemas";
import { PROJECT_STATUSES } from "@/api/constants";

export function ProjectFormModal({ open, onClose, project = null, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title={project ? "Edit project" : "New project"}>
      <ProjectFormBody project={project} onClose={onClose} onSaved={onSaved} />
    </Modal>
  );
}

function ProjectFormBody({ project, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(project);
  const create = useCreateProject();
  const update = useUpdateProject(project?.id);
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: project?.name ?? "",
      description: project?.description ?? "",
      status: project?.status ?? "active",
    },
  });

  const onSubmit = async (values) => {
    setFormError(null);
    const description = values.description?.trim() || null;

    try {
      let saved;
      if (isEdit) {
        const changes = {};
        if (values.name !== project.name) changes.name = values.name;
        if (description !== (project.description ?? null)) changes.description = description;
        if (values.status !== project.status) changes.status = values.status;
        if (Object.keys(changes).length === 0) {
          onClose();
          return;
        }
        saved = await update.mutateAsync(changes);
        toast.success("Project updated");
      } else {
        saved = await create.mutateAsync({ name: values.name, description });
        toast.success("Project created");
      }
      onClose();
      onSaved?.(saved);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        for (const [name, message] of Object.entries(error.fieldErrors)) {
          setError(name, { message });
        }
      } else {
        setFormError(getErrorMessage(error)); // e.g. 403: only the owner can update
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormError message={formError} />
      <Input label="Name" required autoFocus error={errors.name?.message} {...register("name")} />
      <Textarea label="Description" error={errors.description?.message} {...register("description")} />
      {isEdit && (
        <Select label="Status" error={errors.status?.message} {...register("status")}>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PROJECT_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {isEdit ? "Save changes" : "Create project"}
        </Button>
      </div>
    </form>
  );
}