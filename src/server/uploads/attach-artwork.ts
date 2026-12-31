import "server-only";

import { customerCanEditArtwork } from "@/core/pipeline/artwork-edit";
import { PipelineError } from "@/server/pipeline/errors";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import type { InspectedUpload } from "@/server/uploads/inspect-upload";

/** The service role bypasses RLS, so ownership is checked here before any write. */
export async function requireEditableJob(args: {
  jobId: string;
  accountId: string;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, order_id, stage, archived_at")
    .eq("id", args.jobId)
    .maybeSingle();
  if (!job || job.archived_at) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const { data: order } = await supabase
    .from("orders")
    .select("account_id, status")
    .eq("id", job.order_id)
    .maybeSingle();
  if (!order || order.account_id !== args.accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (!customerCanEditArtwork(order.status, job.stage)) {
    throw new PipelineError(409, "JOB_LOCKED", "This job can no longer be edited.");
  }
}

export async function recordUpload(args: {
  accountId: string;
  jobId: string | null;
  kind: "logo" | "artwork";
  path: string;
  inspected: InspectedUpload;
}): Promise<string> {
  const { data, error } = await createServiceSupabase()
    .from("assets")
    .insert({
      account_id: args.accountId,
      job_id: args.jobId,
      kind: args.kind,
      path: args.path,
      mime: args.inspected.mime,
      bytes: args.inspected.bytes,
      width_px: args.inspected.widthPx,
      height_px: args.inspected.heightPx,
      sha256: args.inspected.sha256,
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not record the upload.");
  }
  return data.id;
}

/** Earlier proofs show the old file, so none of them may stay approved. */
export async function switchToUploadedArtwork(args: {
  jobId: string;
  actorId: string;
  needsStaffCheck: boolean;
  note: string;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const { data: job, error } = await supabase
    .from("jobs")
    .update({
      artwork_source: "upload",
      needs_staff_check: args.needsStaffCheck,
      files_status: "locked",
    })
    .eq("id", args.jobId)
    .select("stage")
    .single();
  const { error: proofError } = await supabase
    .from("proofs")
    .update({ status: "superseded" })
    .eq("job_id", args.jobId)
    .in("status", ["pending", "approved"]);
  if (error || !job || proofError) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not save the artwork.");
  }
  await supabase.from("job_events").insert({
    job_id: args.jobId,
    actor_id: args.actorId,
    type: "artwork_uploaded",
    from_stage: job.stage,
    to_stage: job.stage,
    note: args.note,
  });
}
