import "server-only";

import { latestProof } from "@/core/pipeline/unlock";
import { parseDesign } from "@/core/layout/design";
import { parseProductConfig } from "@/core/catalogue/product-config";
import { scoreDesign } from "@/core/preflight/score-design";
import { loadDesignAssetMeta } from "@/server/assets/stored-artwork";
import { loadAllGlyphFonts } from "@/server/fonts";
import { advanceJob } from "@/server/pipeline/advance-job";
import { PipelineError } from "@/server/pipeline/errors";
import { hashesMatch } from "@/server/proofs/hash";
import { unlockJobFiles } from "@/server/print/unlock-files";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { adminNotifyAddress, queueEmail } from "@/server/email/notify";
import type { ProofSnapshot } from "@/core/proofs/canonical";

type ProofRecord = {
  id: string;
  job_id: string;
  version: number;
  snapshot: ProofSnapshot;
  snapshot_hash: string;
  status: string;
};

export async function approveProof(args: {
  proofId: string;
  userId: string;
  accountId: string;
  confirmed: boolean;
  snapshotHash: string;
  ip: string | null;
}): Promise<void> {
  if (!args.confirmed) {
    throw new PipelineError(
      422,
      "CONFIRMATION_REQUIRED",
      "Tick that you have checked spelling, numbers and layout.",
    );
  }

  const loaded = await loadProofForCustomer(args.proofId, args.accountId);
  if (loaded.proof.status !== "pending") {
    throw new PipelineError(409, "PROOF_NOT_PENDING", "This proof is no longer waiting for a decision.");
  }
  if (loaded.latest.id !== loaded.proof.id) {
    throw new PipelineError(409, "NEWER_VERSION", "A newer version is ready.");
  }
  if (loaded.proof.snapshot.artworkSource === "upload" && loaded.job.needs_staff_check) {
    throw new PipelineError(
      409,
      "STAFF_CHECK_PENDING",
      "We are still checking your artwork. We will email you when the proof is ready to approve.",
    );
  }
  if (args.snapshotHash !== loaded.proof.snapshot_hash) {
    throw new PipelineError(409, "HASH_MISMATCH", "The proof hash does not match.");
  }
  if (!hashesMatch(loaded.proof.snapshot_hash, loaded.proof.snapshot)) {
    throw new PipelineError(409, "HASH_MISMATCH", "The proof hash does not match.");
  }

  const supabase = createServiceSupabase();
  const { data: updated } = await supabase
    .from("proofs")
    .update({ status: "approved" })
    .eq("id", loaded.proof.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (!updated) {
    throw new PipelineError(409, "NEWER_VERSION", "A newer version is ready.");
  }

  await supabase.from("proof_decisions").insert({
    proof_id: loaded.proof.id,
    decision: "approved",
    decided_by: args.userId,
    snapshot_hash: loaded.proof.snapshot_hash,
    ip: args.ip,
  });

  if (loaded.proof.snapshot.artworkSource === "designer" && loaded.proof.snapshot.design) {
    const design = parseDesign(loaded.proof.snapshot.design);
    let readiness: number | null = null;
    const { data: product } = await supabase
      .from("products")
      .select("config")
      .eq("id", loaded.job.product_id)
      .maybeSingle();
    if (product) {
      const productConfig = parseProductConfig(product.config);
      readiness = scoreDesign({
        design,
        fonts: loadAllGlyphFonts(),
        assets: await loadDesignAssetMeta(args.accountId, design),
        rules: {
          safeMm: productConfig.print.safeMm,
          keepouts: productConfig.print.keepouts,
          dpi: productConfig.print.dpi,
        },
      }).score;
    }
    const { data: previewRow } = await supabase
      .from("proofs")
      .select("preview_paths")
      .eq("id", loaded.proof.id)
      .maybeSingle();
    const preview =
      previewRow?.preview_paths && typeof previewRow.preview_paths === "object"
        ? (previewRow.preview_paths as Record<string, unknown>)
        : {};
    await supabase.from("saved_designs").insert({
      account_id: args.accountId,
      product_id: loaded.job.product_id,
      name: `Proof v${loaded.proof.version}`,
      config: loaded.job.config,
      design,
      readiness_score: readiness,
      source_proof_id: loaded.proof.id,
      thumbnail_path: typeof preview.png === "string" ? preview.png : null,
    });
  }

  const email = await customerEmail(args.userId);
  if (email) {
    await queueEmail({
      to: email,
      template: "proof_approved",
      dedupeKey: `proof:${loaded.proof.id}:approved`,
      text: `You approved proof v${loaded.proof.version}.`,
      actionPath: `/proofs/${loaded.proof.id}`,
      actionLabel: "View the proof",
      orderId: loaded.order.id,
      jobId: loaded.job.id,
    });
  }

  if (loaded.order.status === "paid") {
    await unlockJobFiles(loaded.job.id);
  }
}

export async function requestProofChanges(args: {
  proofId: string;
  userId: string;
  accountId: string;
  comment: string;
  snapshotHash: string;
  ip: string | null;
}): Promise<void> {
  const comment = args.comment.trim();
  if (comment.length < 1) {
    throw new PipelineError(422, "COMMENT_REQUIRED", "Say what needs to change.");
  }

  const loaded = await loadProofForCustomer(args.proofId, args.accountId);
  if (loaded.proof.status !== "pending") {
    throw new PipelineError(409, "PROOF_NOT_PENDING", "This proof is no longer waiting for a decision.");
  }
  if (loaded.latest.id !== loaded.proof.id) {
    throw new PipelineError(409, "NEWER_VERSION", "A newer version is ready.");
  }
  if (args.snapshotHash !== loaded.proof.snapshot_hash) {
    throw new PipelineError(409, "HASH_MISMATCH", "The proof hash does not match.");
  }

  const supabase = createServiceSupabase();
  const { data: updated } = await supabase
    .from("proofs")
    .update({ status: "changes_requested" })
    .eq("id", loaded.proof.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (!updated) {
    throw new PipelineError(409, "NEWER_VERSION", "A newer version is ready.");
  }

  await supabase.from("proof_decisions").insert({
    proof_id: loaded.proof.id,
    decision: "changes_requested",
    decided_by: args.userId,
    comment,
    snapshot_hash: loaded.proof.snapshot_hash,
    ip: args.ip,
  });

  if (loaded.job.stage === "proof") {
    await advanceJob({
      jobId: loaded.job.id,
      to: "artwork",
      actor: "system",
      actorId: args.userId,
      note: comment,
    });
  }

  const admin = adminNotifyAddress();
  if (admin) {
    await queueEmail({
      to: admin,
      template: "changes_requested",
      dedupeKey: `proof:${loaded.proof.id}:changes`,
      text: `Changes requested on proof v${loaded.proof.version}: ${comment}`,
      actionPath: `/admin/jobs/${loaded.job.id}`,
      actionLabel: "Open the job",
      orderId: loaded.order.id,
      jobId: loaded.job.id,
    });
  }
}

async function loadProofForCustomer(proofId: string, accountId: string) {
  const supabase = createServiceSupabase();
  const { data: proof } = await supabase
    .from("proofs")
    .select("id, job_id, version, snapshot, snapshot_hash, status")
    .eq("id", proofId)
    .maybeSingle();
  if (!proof) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const record = proof as ProofRecord;
  const { data: job } = await supabase
    .from("jobs")
    .select("id, order_id, product_id, config, stage, needs_staff_check")
    .eq("id", record.job_id)
    .maybeSingle();
  if (!job) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const { data: order } = await supabase
    .from("orders")
    .select("id, account_id, status")
    .eq("id", job.order_id)
    .maybeSingle();
  if (!order || order.account_id !== accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const { data: proofs } = await supabase
    .from("proofs")
    .select("id, version, status")
    .eq("job_id", job.id);
  const latest = latestProof(proofs ?? []);
  if (!latest) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  return { proof: record, job, order, latest };
}

async function customerEmail(userId: string): Promise<string | null> {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data.user?.email) {
    return null;
  }
  return data.user.email;
}
