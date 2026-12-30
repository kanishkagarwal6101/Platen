"use server";

import { redirect } from "next/navigation";
import type { AuthFormState } from "@/lib/auth-form-state";
import {
  GENERIC_LOGIN_ERROR,
  loginSchema,
  resetRequestSchema,
  signupSchema,
  updatePasswordSchema,
} from "@/lib/auth-schemas";
import { getSiteUrl, getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";

function missingConfigState(): AuthFormState {
  return {
    error:
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local.",
    message: null,
  };
}

function safeNextPath(raw: FormDataEntryValue | null): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/account";
  }
  return raw;
}

export async function loginAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!getSupabasePublicConfig()) {
    return missingConfigState();
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: GENERIC_LOGIN_ERROR, message: null };
  }

  const supabase = await createUserSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: GENERIC_LOGIN_ERROR, message: null };
  }

  redirect(safeNextPath(formData.get("next")));
}

export async function signupAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!getSupabasePublicConfig()) {
    return missingConfigState();
  }

  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.message ?? "Check the form and try again.", message: null };
  }

  const supabase = await createUserSupabase();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${getSiteUrl()}/auth/callback`,
    },
  });
  if (error) {
    return {
      error: "Could not create the account. Try a different email or sign in.",
      message: null,
    };
  }

  redirect(safeNextPath(formData.get("next")));
}

export async function resetRequestAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!getSupabasePublicConfig()) {
    return missingConfigState();
  }

  const parsed = resetRequestSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return {
      error: null,
      message: "If that email is registered, a reset link is on its way.",
    };
  }

  const supabase = await createUserSupabase();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getSiteUrl()}/auth/callback?next=/reset-password`,
  });

  return {
    error: null,
    message: "If that email is registered, a reset link is on its way.",
  };
}

export async function updatePasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!getSupabasePublicConfig()) {
    return missingConfigState();
  }

  const parsed = updatePasswordSchema.safeParse({
    password: formData.get("password"),
  });
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.message ?? "Use at least 10 characters.", message: null };
  }

  const supabase = await createUserSupabase();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { error: "Could not update the password. Request a new reset link.", message: null };
  }

  redirect("/account");
}

export async function signOutAction(): Promise<void> {
  if (!getSupabasePublicConfig()) {
    redirect("/");
  }
  const supabase = await createUserSupabase();
  await supabase.auth.signOut();
  redirect("/");
}
