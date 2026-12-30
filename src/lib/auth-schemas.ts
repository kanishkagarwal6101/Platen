import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 10;

export const emailSchema = z.string().trim().email().max(320);

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const signupSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your name.").max(120),
  email: emailSchema,
  password: passwordSchema,
});

export const resetRequestSchema = z.object({
  email: emailSchema,
});

export const updatePasswordSchema = z.object({
  password: passwordSchema,
});

export const profileRoleSchema = z.enum(["customer", "admin"]);
export const profileStatusSchema = z.enum(["active", "disabled"]);

export const profileSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string(),
  phone: z.string().nullable(),
  role: profileRoleSchema,
  status: profileStatusSchema,
  created_at: z.string(),
});

export type Profile = z.infer<typeof profileSchema>;
export type ProfileRole = z.infer<typeof profileRoleSchema>;

/** Login failures must not reveal whether the email exists (SPEC §14.2). */
export const GENERIC_LOGIN_ERROR = "Email or password is incorrect.";
