import "server-only";

import { createHash } from "node:crypto";
import { parseProductConfig } from "@/core/catalogue/product-config";
import { parseDesign } from "@/core/layout/design";
import { canUnlockFiles, latestProof } from "@/core/pipeline/unlock";
import { productionObjectPath } from "@/core/naming/print-filename";
import { snapshotDesign, type ProofSnapshot } from "@/core/proofs/canonical";
import { loadDesignImages } from "@/server/assets/stored-artwork";
import { hashesMatch } from "@/server/proofs/hash";
import { renderPrintFiles } from "@/server/rendering/print-engine";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { adminNotifyAddress, queueEmail } from "@/server/email/notify";
import { csvRowsFromSnapshot } from "@/server/print/snapshot-csv";
import { kickPrintWorker } from "@/server/print/kick-worker";

/**
 * Generate production files only from the approved proof snapshot.
 * The worker and any download route must call canUnlockFiles independently.
 */
export async function unlockJobFiles(jobId: string): Promise<void> {
  const supabase = createServiceSupabase();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, order_id, job_no, product_id, files_status, artwork_source")
    .eq("id", jobId)
    .maybeSingle();
  if (!job) {
    return;
  }
  const { data: order } = await supabase
    .from("orders")
    .select("id, account_id, order_number, status")
    .eq("id", job.order_id)
    .maybeSingle();
  if (!order) {
    return;
  }
  const { data: proofs } = await supabase
    .from("proofs")
    .select("id, version, status, snapshot, snapshot_hash, created_at")
    .eq("job_id", jobId);
  const current = latestProof(proofs ?? []);
  const snapshot = current?.snapshot as ProofSnapshot | undefined;
  const hashOk = Boolean(
    current && snapshot && hashesMatch(current.snapshot_hash, snapshot),
  );
  if (
    !canUnlockFiles({
      latestProof: current
        ? {
            version: current.version,
            status: current.status as "pending" | "approved" | "changes_requested" | "superseded",
            snapshotHash: current.snapshot_hash,
          }
        : null,
      snapshotHashMatches: hashOk,
      orderPaid: order.status === "paid",
    })
  ) {
    return;
  }
  if (!current || !snapshot) {
    return;
  }

  const csvRows = csvRowsFromSnapshot(snapshot);
  if (csvRows && csvRows.length > 0) {
    await supabase.from("jobs").update({ files_status: "generating" }).eq("id", jobId);
    const existing = await supabase
      .from("print_runs")
      .select("id, status")
      .eq("job_id", jobId)
      .eq("proof_id", current.id)
      .in("status", ["queued", "running", "ready"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing.data?.status === "ready") {
      await supabase.from("jobs").update({ files_status: "ready" }).eq("id", jobId);
      return;
    }
    let runId = existing.data?.id;
    if (!runId) {
      const created = await supabase
        .from("print_runs")
        .insert({
          job_id: jobId,
          proof_id: current.id,
          status: "queued",
          rows_total: csvRows.length,
          rows_done: 0,
        })
        .select("id")
        .single();
      if (created.error || !created.data) {
        await supabase.from("jobs").update({ files_status: "failed" }).eq("id", jobId);
        return;
      }
      runId = created.data.id;
    }
    kickPrintWorker(runId);
    return;
  }

  const { data: product } = await supabase
    .from("products")
    .select("config")
    .eq("id", job.product_id)
    .maybeSingle();
  if (!product) {
    return;
  }
  const config = parseProductConfig(product.config);
  const { data: decision } = await supabase
    .from("proof_decisions")
    .select("decided_at")
    .eq("proof_id", current.id)
    // A reorder carries its approval over instead of recording a new one.
    .in("decision", ["approved", "carried_over"])
    .order("decided_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const approvalDate = decision?.decided_at
    ? new Date(decision.decided_at)
    : new Date();

  await supabase.from("jobs").update({ files_status: "generating" }).eq("id", jobId);

  const run = await supabase
    .from("print_runs")
    .insert({
      job_id: jobId,
      proof_id: current.id,
      status: "running",
      rows_total: 1,
      rows_done: 0,
    })
    .select("id")
    .single();
  if (run.error || !run.data) {
    await supabase.from("jobs").update({ files_status: "failed" }).eq("id", jobId);
    return;
  }

  try {
    const approved = snapshotDesign(snapshot);
    if (!approved) {
      throw new Error(
        "This approved proof has no printable artwork. Reopen it and issue a new version.",
      );
    }
    const design = parseDesign(approved);
    const rendered = await renderPrintFiles({
      design,
      images: await loadDesignImages({
        accountId: order.account_id,
        design,
        dpi: config.print.dpi,
        colourMode: config.print.colourMode,
      }),
      rules: {
        bleedMm: config.print.bleedMm,
        dpi: config.print.dpi,
        colourMode: config.print.colourMode,
        mirror: config.print.mirror,
        cutLine: config.print.cutLine,
      },
      names: {
        orderNumber: order.order_number,
        productCode: config.code,
        approvalDate,
        jobNo: job.job_no,
      },
    });

    const pdfName = rendered.pdfFilename ?? "print.pdf";
    const pngName = rendered.pngFilename ?? "print.png";
    const pdfPath = productionObjectPath(order.order_number, pdfName);
    const pngPath = productionObjectPath(order.order_number, pngName);

    const pdfUp = await supabase.storage
      .from("production")
      .upload(pdfPath, rendered.pdfBytes, { contentType: "application/pdf", upsert: true });
    const pngUp = await supabase.storage
      .from("production")
      .upload(pngPath, rendered.pngBytes, { contentType: "image/png", upsert: true });
    if (pdfUp.error || pngUp.error) {
      throw new Error("Could not store production files.");
    }

    await supabase.from("print_files").insert([
      {
        print_run_id: run.data.id,
        row_no: null,
        kind: "pdf",
        path: pdfPath,
        filename: pdfName,
        bytes: rendered.pdfBytes.byteLength,
        sha256: createHash("sha256").update(rendered.pdfBytes).digest("hex"),
      },
      {
        print_run_id: run.data.id,
        row_no: null,
        kind: "png",
        path: pngPath,
        filename: pngName,
        bytes: rendered.pngBytes.byteLength,
        sha256: createHash("sha256").update(rendered.pngBytes).digest("hex"),
      },
    ]);
    await supabase
      .from("print_runs")
      .update({ status: "ready", rows_done: 1 })
      .eq("id", run.data.id);
    await supabase.from("jobs").update({ files_status: "ready" }).eq("id", jobId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Print run failed";
    await supabase
      .from("print_runs")
      .update({ status: "failed", error: message })
      .eq("id", run.data.id);
    await supabase.from("jobs").update({ files_status: "failed" }).eq("id", jobId);
    const admin = adminNotifyAddress();
    if (admin) {
      await queueEmail({
        to: admin,
        template: "print_run_failed",
        dedupeKey: `job:${jobId}:print-failed:${run.data.id}`,
        text: `Print run failed for job ${jobId}: ${message}`,
        actionPath: `/admin/jobs/${jobId}`,
        actionLabel: "Open the job",
        orderId: order.id,
        jobId,
      });
    }
  }
}

export async function jobUnlockState(jobId: string): Promise<{
  unlocked: boolean;
  reason: string;
}> {
  const supabase = createServiceSupabase();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, order_id, files_status")
    .eq("id", jobId)
    .maybeSingle();
  if (!job) {
    return { unlocked: false, reason: "Not found." };
  }
  const [{ data: order }, { data: proofs }] = await Promise.all([
    supabase.from("orders").select("status").eq("id", job.order_id).maybeSingle(),
    supabase
      .from("proofs")
      .select("version, status, snapshot, snapshot_hash")
      .eq("job_id", jobId),
  ]);
  const current = latestProof(proofs ?? []);
  const hashOk = Boolean(
    current && hashesMatch(current.snapshot_hash, current.snapshot),
  );
  const unlocked = canUnlockFiles({
    latestProof: current
      ? {
          version: current.version,
          status: current.status as "pending" | "approved" | "changes_requested" | "superseded",
          snapshotHash: current.snapshot_hash,
        }
      : null,
    snapshotHashMatches: hashOk,
    orderPaid: order?.status === "paid",
  });
  if (unlocked) {
    return { unlocked: true, reason: "Approved proof and payment are both present." };
  }
  if (order?.status !== "paid") {
    return { unlocked: false, reason: "The order is not paid." };
  }
  if (!current || current.status !== "approved") {
    return { unlocked: false, reason: "The current proof is not approved." };
  }
  return { unlocked: false, reason: "The proof hash does not match." };
}
