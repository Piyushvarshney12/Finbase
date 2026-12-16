import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ApiError, getErrorMessage } from "@/api/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
import { useAddMember, useRemoveMember } from "@/hooks/useProjects";
import { useToast } from "@/hooks/useToast";
import { memberSchema } from "@/lib/schemas";

function AddMemberForm({ projectId }) {
  const toast = useToast();
  const addMember = useAddMember(projectId);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(memberSchema), defaultValues: { email: "" } });

  const onSubmit = async ({ email }) => {
    try {
      await addMember.mutateAsync(email);
      toast.success("Member added");
      reset();
    } catch (error) {
      // 404 no such user, 409 already a member, 422 inactive account: all belong to the email field
      if (error instanceof ApiError && [404, 409, 422].includes(error.status)) {
        setError("email", { message: error.message });
      } else {
        toast.error(getErrorMessage(error));
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-2 border-t border-slate-100 pt-4">
      <Input
        label="Add a member by email"
        type="email"
        placeholder="teammate@example.com"
        hint="They need an account first"
        error={errors.email?.message}
        {...register("email")}
      />
      <Button type="submit" size="sm" loading={isSubmitting}>
        Add member
      </Button>
    </form>
  );
}

export function MembersPanel({ project, isOwner }) {
  const { user } = useAuth();
  const toast = useToast();
  const removeMember = useRemoveMember(project.id);
  const [memberToRemove, setMemberToRemove] = useState(null);

  const closeConfirm = () => {
    setMemberToRemove(null);
    removeMember.reset();
  };

  const confirmRemove = async () => {
    try {
      await removeMember.mutateAsync(memberToRemove.user_id);
      toast.success("Member removed");
      closeConfirm();
    } catch {
      // The dialog shows removeMember.error and stays open
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">
        Members <span className="text-sm font-normal text-slate-500">({project.members.length})</span>
      </h2>

      <ul className="divide-y divide-slate-100">
        {project.members.map((member) => (
          <li key={member.user_id} className="flex items-center justify-between gap-2 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">
                {member.full_name}
                {member.user_id === user?.id && <span className="text-slate-400"> (you)</span>}
              </p>
              <p className="truncate text-xs text-slate-500">{member.email}</p>
            </div>
            {member.is_owner ? (
              <Badge tone="indigo">Owner</Badge>
            ) : (
              isOwner && (
                <Button variant="ghost" size="sm" onClick={() => setMemberToRemove(member)}>
                  Remove
                </Button>
              )
            )}
          </li>
        ))}
      </ul>

      {isOwner && <AddMemberForm projectId={project.id} />}

      <ConfirmDialog
        open={memberToRemove !== null}
        title="Remove member?"
        message={`${memberToRemove?.full_name ?? "This member"} will lose access to the project, and their open tasks will become unassigned.`}
        confirmLabel="Remove"
        loading={removeMember.isPending}
        error={removeMember.error ? getErrorMessage(removeMember.error) : null}
        onConfirm={confirmRemove}
        onCancel={closeConfirm}
      />
    </section>
  );
}