import "server-only";

import { z } from "zod";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { PipelineError } from "@/server/pipeline/errors";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { createUserSupabase } from "@/server/supabase/user-client";

export const designRenameSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export async function listDesignsForAccount(accountId: string) {
  const supabase = await createUserSupabase();
  const query = await supabase
    .from("saved_designs")
    .select("id, name, product_id, config, readiness_score, source_proof_id, created_at")
    .eq("account_id", accountId)
    .order("created_at", { ascending: false });
  throwIfDbUnavailable(query.error);
  return query.data ?? [];
}

export async function renameDesign(args: {
  accountId: string;
  designId: string;
  name: string;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const existing = await supabase
    .from("saved_designs")
    .select("id, account_id")
    .eq("id", args.designId)
    .maybeSingle();
  throwIfDbUnavailable(existing.error);
  if (!existing.data || existing.data.account_id !== args.accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const updated = await supabase
    .from("saved_designs")
    .update({ name: args.name })
    .eq("id", args.designId);
  throwIfDbUnavailable(updated.error);
  if (updated.error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not rename the design.");
  }
}

export async function deleteDesign(args: {
  accountId: string;
  designId: string;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const existing = await supabase
    .from("saved_designs")
    .select("id, account_id")
    .eq("id", args.designId)
    .maybeSingle();
  throwIfDbUnavailable(existing.error);
  if (!existing.data || existing.data.account_id !== args.accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const removed = await supabase.from("saved_designs").delete().eq("id", args.designId);
  throwIfDbUnavailable(removed.error);
}
