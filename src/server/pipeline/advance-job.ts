import "server-only";

import {
  planAdvance,
  type AdvanceActor,
} from "@/core/pipeline/advance";
import { latestProof } from "@/core/pipeline/unlock";
import {
  isJobStage,
  type ArtworkSource,
  type FilesStatus,
  type JobStage,
  type ProofStatus,
} from "@/core/pipeline/stages";
import { hashesMatch } from "@/server/proofs/hash";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { PipelineError } from "./errors";

export type AdvanceJobInput = {
  jobId: string;
  to: JobStage;
  actor: AdvanceActor;
  actorId: string | null;
  note?: string;
};

type JobRow = {
  id: string;
  order_id: string;
  stage: string;
  files_status: string;
  artwork_source: string;
};

type ProofRow = {
  id: string;
  version: number;
  status: string;
  snapshot: unknown;
  snapshot_hash: string;
};

/**
 * Sole mutator of jobs.stage (SPEC §9.1). Updates only when the row is still
 * in the expected from-stage, which is the optimistic form of a row lock.
 */
export async function advanceJob(input: AdvanceJobInput): Promise<{
  from: JobStage;
  to: JobStage;
}> {
  const supabase = createServiceSupabase();
  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, order_id, stage, files_status, artwork_source")
    .eq("id", input.jobId)
    .maybeSingle();
  if (error || !job) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  const row = job as JobRow;
  if (!isJobStage(row.stage) || !isJobStage(input.to)) {
    throw new PipelineError(409, "ILLEGAL_MOVE", "Unknown pipeline stage.");
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, status")
    .eq("id", row.order_id)
    .maybeSingle();
  if (!order) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  const { data: proofRows } = await supabase
    .from("proofs")
    .select("id, version, status, snapshot, snapshot_hash")
    .eq("job_id", row.id);
  const proofs = (proofRows ?? []) as ProofRow[];
  const current = latestProof(proofs);
  const latestProofApproved =
    current?.status === "approved" && hashesMatch(current.snapshot_hash, current.snapshot);

  const plan = planAdvance({
    from: row.stage,
    to: input.to,
    actor: input.actor,
    orderPaid: order.status === "paid",
    artworkSource: row.artwork_source as ArtworkSource,
    hasCurrentProof: current !== null && current.status !== "superseded",
    latestProofApproved,
    filesStatus: row.files_status as FilesStatus,
  });
  if (!plan.ok) {
    throw new PipelineError(409, plan.code, plan.message);
  }

  const { data: updated, error: updateError } = await supabase
    .from("jobs")
    .update(
      input.to === "completed"
        ? { stage: input.to, archived_at: new Date().toISOString() }
        : { stage: input.to },
    )
    .eq("id", row.id)
    .eq("stage", row.stage)
    .select("id")
    .maybeSingle();
  if (updateError || !updated) {
    throw new PipelineError(
      409,
      "ILLEGAL_MOVE",
      "The job moved while this change was being applied.",
    );
  }

  await supabase.from("job_events").insert({
    job_id: row.id,
    actor_id: input.actorId,
    type: "stage",
    from_stage: row.stage,
    to_stage: input.to,
    note: input.note ?? null,
  });

  return { from: row.stage, to: input.to };
}

export async function advanceJobThrough(
  jobId: string,
  stages: readonly JobStage[],
  actorId: string | null,
  note: string,
): Promise<void> {
  for (const to of stages) {
    await advanceJob({
      jobId,
      to,
      actor: "system",
      actorId,
      note,
    });
  }
}

export function proofStatus(value: string): ProofStatus | null {
  if (
    value === "pending" ||
    value === "approved" ||
    value === "changes_requested" ||
    value === "superseded"
  ) {
    return value;
  }
  return null;
}
