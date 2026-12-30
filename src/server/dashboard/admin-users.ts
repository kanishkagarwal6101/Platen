import "server-only";

import { z } from "zod";
import { adminSelfChangeBlock } from "@/core/dashboard/admin-guard";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { PipelineError } from "@/server/pipeline/errors";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const userPatchSchema = z.object({
  role: z.enum(["customer", "admin"]).optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

export async function searchUsers(query: string) {
  const supabase = createServiceSupabase();
  let request = supabase
    .from("profiles")
    .select("id, full_name, phone, role, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (query.trim().length > 0) {
    request = request.ilike("full_name", `%${query.trim()}%`);
  }
  const result = await request;
  throwIfDbUnavailable(result.error);
  if (result.error) {
    throw new Error("Could not load users.");
  }

  const users = [];
  for (const profile of result.data ?? []) {
    const email =
      (await supabase.auth.admin.getUserById(profile.id)).data.user?.email ?? null;
    users.push({ ...profile, email });
  }
  return users;
}

export async function loadUserDetail(userId: string) {
  const supabase = createServiceSupabase();
  const profileQuery = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, status, created_at")
    .eq("id", userId)
    .maybeSingle();
  throwIfDbUnavailable(profileQuery.error);
  if (!profileQuery.data) {
    return null;
  }
  const email =
    (await supabase.auth.admin.getUserById(userId)).data.user?.email ?? null;
  const membership = await supabase
    .from("account_members")
    .select("account_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  const orders = membership.data
    ? await supabase
        .from("orders")
        .select("id, order_number, status, gross_minor, currency, paid_at, created_at")
        .eq("account_id", membership.data.account_id)
        .order("created_at", { ascending: false })
    : { data: [], error: null };
  throwIfDbUnavailable(orders.error);
  return {
    profile: { ...profileQuery.data, email },
    orders: orders.data ?? [],
  };
}

export async function updateUserAsAdmin(args: {
  actorId: string;
  targetId: string;
  role?: "customer" | "admin";
  status?: "active" | "disabled";
}): Promise<void> {
  const blocked = adminSelfChangeBlock({
    actorId: args.actorId,
    targetId: args.targetId,
    nextRole: args.role,
    nextStatus: args.status,
  });
  if (blocked) {
    throw new PipelineError(409, "ADMIN_SELF", blocked);
  }
  const supabase = createServiceSupabase();
  const existing = await supabase
    .from("profiles")
    .select("id")
    .eq("id", args.targetId)
    .maybeSingle();
  throwIfDbUnavailable(existing.error);
  if (!existing.data) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const patch: { role?: "customer" | "admin"; status?: "active" | "disabled" } = {};
  if (args.role) {
    patch.role = args.role;
  }
  if (args.status) {
    patch.status = args.status;
  }
  const updated = await supabase.from("profiles").update(patch).eq("id", args.targetId);
  throwIfDbUnavailable(updated.error);
  if (updated.error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not update the user.");
  }
}
