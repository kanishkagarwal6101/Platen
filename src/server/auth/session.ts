import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { profileSchema, type Profile } from "@/lib/auth-schemas";
import { getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";

export type SessionUser = {
  id: string;
  email: string | undefined;
  profile: Profile;
};

export class AuthRequiredError extends Error {
  readonly status: 401 | 404 | 503;
  readonly code: string;

  constructor(status: 401 | 404 | 503, code: string, message: string) {
    super(message);
    this.name = "AuthRequiredError";
    this.status = status;
    this.code = code;
  }
}

const loadSessionUser = cache(async function loadSessionUser(): Promise<SessionUser | null> {
  if (!getSupabasePublicConfig()) {
    return null;
  }

  const cookieStore = await cookies();
  const hasSessionCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.includes("-auth-token"));
  if (!hasSessionCookie) {
    return null;
  }

  const supabase = await createUserSupabase();
  const { data } = await supabase.auth.getClaims();
  const subject = data?.claims?.sub;
  if (typeof subject !== "string" || subject.length === 0) {
    return null;
  }

  const { data: row, error } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, status, created_at")
    .eq("id", subject)
    .maybeSingle();

  if (error || !row) {
    return null;
  }

  const parsed = profileSchema.safeParse(row);
  if (!parsed.success || parsed.data.status !== "active") {
    return null;
  }

  const emailClaim = data?.claims?.email;
  return {
    id: subject,
    email: typeof emailClaim === "string" ? emailClaim : undefined,
    profile: parsed.data,
  };
});

export async function getOptionalUser(): Promise<SessionUser | null> {
  try {
    return await loadSessionUser();
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  if (!getSupabasePublicConfig()) {
    throw new AuthRequiredError(
      503,
      "SUPABASE_NOT_CONFIGURED",
      "Supabase is not configured.",
    );
  }
  const user = await loadSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.profile.role !== "admin") {
    // Hide the admin surface from customers, same 404 rule as foreign records.
    notFound();
  }
  return user;
}

export async function requireUserApi(): Promise<SessionUser> {
  if (!getSupabasePublicConfig()) {
    throw new AuthRequiredError(
      503,
      "SUPABASE_NOT_CONFIGURED",
      "Supabase is not configured.",
    );
  }
  const user = await loadSessionUser();
  if (!user) {
    throw new AuthRequiredError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  return user;
}

export async function requireAdminApi(): Promise<SessionUser> {
  const user = await requireUserApi();
  if (user.profile.role !== "admin") {
    throw new AuthRequiredError(404, "NOT_FOUND", "Not found.");
  }
  return user;
}
