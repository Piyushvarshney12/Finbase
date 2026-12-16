import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, getErrorMessage } from "@/api/client";
import { AuthCard } from "@/components/layout/AuthCard";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
import { registerSchema } from "@/lib/schemas";

export default function RegisterPage() {
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState(null);

  const {
    register: field,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async ({ full_name, email, password }) => {
    setFormError(null);
    try {
      await signUp({ full_name, email, password });
      navigate("/", { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setError("email", { message: "An account with this email already exists" });
      } else if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        for (const [name, message] of Object.entries(error.fieldErrors)) {
          setError(name, { message });
        }
      } else {
        setFormError(getErrorMessage(error));
      }
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Start organizing your projects"
      footer={
        <>
          Already registered?{" "}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormError message={formError} />
        <Input label="Full name" autoComplete="name" required error={errors.full_name?.message} {...field("full_name")} />
        <Input label="Email" type="email" autoComplete="email" required error={errors.email?.message} {...field("email")} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          hint="8–72 characters, with at least one letter and one number"
          error={errors.password?.message}
          {...field("password")}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...field("confirmPassword")}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}