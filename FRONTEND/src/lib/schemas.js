import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/api/constants";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(120, "Name is too long"),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password must be at most 72 characters")
      .regex(/[A-Za-z]/, "Password must contain a letter")
      .regex(/\d/, "Password must contain a number"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(150, "Name is too long (max 150)"),
  description: z.string().trim().max(2000, "Description is too long (max 2000)").optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long (max 200)"),
  description: z.string().trim().max(5000, "Description is too long (max 5000)").optional(),
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  assignee_id: z.string().optional(), // select value: "" means unassigned
  due_date: z.string().optional(), // "" or YYYY-MM-DD
});

export const memberSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
});