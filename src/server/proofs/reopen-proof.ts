import "server-only";

import { latestProof } from "@/core/pipeline/unlock";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { PipelineError } from "@/server/pipeline/errors";
import { createServiceSupabase } from "@/server/supabase/admin-client";

/**
 * SPEC §9.2: an admin may reopen a proof before production, with a reason.
 * Existing files lock again. Stage stays put; a new version is issued next.
 */
export async function reopenProof(args: {
  jobId: string;
  adminId: string;
  reason: string;
}): Promise<void> {
  const reason = args.reason.trim();
  if (reason.length < 1) {
    throw new PipelineError(422, "REASON_REQUIRED", "Say why the proof is being reopened.");
  }

  const supabase = createServiceSupabase();
  const jobQuery = await supabase
    .from("jobs")
    .select("id, stage, files_status")
    .eq("id", args.jobId)
    .maybeSingle();
  throwIfDbUnavailable(jobQuery.error);
  if (!jobQuery.data) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (jobQuery.data.stage === "production" || jobQuery.data.stage === "completed") {
    throw new PipelineError(
      409,
      "JOB_LOCKED",
      "A proof can be reopened only before production starts.",
    );
  }

  const proofsQuery = await supabase
    .from("proofs")
    .select("id, version, status")
    .eq("job_id", args.jobId);
  throwIfDbUnavailable(proofsQuery.error);
  const current = latestProof(proofsQuery.data ?? []);
  if (!current) {
    throw new PipelineError(409, "NO_PROOF", "There is no proof to reopen.");
  }

  await supabase
    .from("proofs")
    .update({ status: "superseded" })
    .eq("job_id", args.jobId)
    .in("status", ["pending", "approved"]);

  await supabase
    .from("jobs")
    .update({ files_status: "locked" })
    .eq("id", args.jobId);

  await supabase
    .from("print_runs")
    .update({ status: "failed", error: "Proof reopened; files locked." })
    .eq("job_id", args.jobId)
    .in("status", ["queued", "running", "ready"]);

  await supabase.from("job_events").insert({
    job_id: args.jobId,
    actor_id: args.adminId,
    type: "proof_reopened",
    from_stage: jobQuery.data.stage,
    to_stage: jobQuery.data.stage,
    note: reason,
  });
}
