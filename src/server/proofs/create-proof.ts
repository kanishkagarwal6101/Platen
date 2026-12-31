import "server-only";

import { randomUUID } from "node:crypto";
import { parseProductConfig } from "@/core/catalogue/product-config";
import { parseDesign, type Design } from "@/core/layout/design";
import { scoreDesign } from "@/core/preflight/score-design";
import { validateDesign } from "@/core/constraints/validate-design";
import type { ProofSnapshot } from "@/core/proofs/canonical";
import { latestProof, reusableProof } from "@/core/pipeline/unlock";
import { readStoredJobConfig } from "@/core/dashboard/reorder-compat";
import { uploadDesign } from "@/core/layout/upload-design";
import { designFieldNames, validateCsvMerge } from "@/core/csv";
import { readCsvMerge } from "@/core/csv/job-state";
import {
  assetMeta,
  designAssetIds,
  downloadArtwork,
  findAssets,
  loadDesignImages,
} from "@/server/assets/stored-artwork";
import { loadAllGlyphFonts } from "@/server/fonts";
import { advanceJob } from "@/server/pipeline/advance-job";
import { PipelineError } from "@/server/pipeline/errors";
import { snapshotHash } from "@/server/proofs/hash";
import { renderProofPng } from "@/server/proofs/render-proof";
import { renderContactSheetPng } from "@/server/proofs/contact-sheet";
import {
  measureArtwork,
  preparePrintImage,
  PrintImageError,
  type PrintImages,
} from "@/server/rendering/print-images";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { queueEmail } from "@/server/email/notify";
import type { IncludedCsvRow } from "@/core/csv/validate";

/** Proofs are drawn at 96 dpi; twice that keeps artwork sharp when zoomed. */
const PROOF_IMAGE_DPI = 192;

type JobRecord = {
  id: string;
  order_id: string;
  product_id: string;
  config: unknown;
  artwork_source: "designer" | "upload";
  working_design: unknown;
  stage: string;
  needs_staff_check: boolean;
};

export async function createProofVersion(args: {
  jobId: string;
  actorId: string;
  actorRole: "customer" | "admin";
  accountId: string | null;
  note?: string;
}): Promise<{ proofId: string; version: number; snapshotHash: string }> {
  const supabase = createServiceSupabase();
  const { data: job, error } = await supabase
    .from("jobs")
    .select(
      "id, order_id, product_id, config, artwork_source, working_design, stage, needs_staff_check, archived_at",
    )
    .eq("id", args.jobId)
    .maybeSingle();
  if (error || !job || job.archived_at) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const record = job as JobRecord;

  const { data: order } = await supabase
    .from("orders")
    .select("id, account_id, status, placed_by")
    .eq("id", record.order_id)
    .maybeSingle();
  if (!order) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (args.actorRole !== "admin" && order.account_id !== args.accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (record.stage === "production" || record.stage === "completed") {
    throw new PipelineError(409, "JOB_LOCKED", "This job can no longer take a new proof.");
  }
  // D-2: a customer cannot approve an upload nobody has checked, so only staff
  // issue the proof for one.
  if (args.actorRole !== "admin" && record.artwork_source === "upload") {
    throw new PipelineError(
      409,
      "STAFF_CHECK_PENDING",
      "We check uploaded artwork after you pay, then email you a proof to approve.",
    );
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, config")
    .eq("id", record.product_id)
    .maybeSingle();
  if (!product) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const productConfig = parseProductConfig(product.config);

  const { data: assets } = await supabase
    .from("assets")
    .select("id, kind, sha256, mime, path, created_at")
    .eq("job_id", record.id)
    // Hash order must be stable, or unchanged artwork looks like a new version.
    .order("id");
  const assetRows = assets ?? [];
  // A replacement is uploaded alongside the original, so the newest file wins.
  const artwork =
    assetRows
      .filter((row) => row.kind === "artwork")
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;

  let design: Design | null = null;
  let uploadedDesign: Design | null = null;
  let images: PrintImages = {};
  let logoHashes: (string | null)[] = [];
  if (record.artwork_source === "designer") {
    if (!record.working_design) {
      throw new PipelineError(422, "DESIGN_REQUIRED", "Save a design before creating a proof.");
    }
    design = parseDesign(record.working_design);
    const rules = {
      safeMm: productConfig.print.safeMm,
      keepouts: productConfig.print.keepouts,
    };
    const checked = validateDesign(design, rules);
    if (!checked.ok) {
      throw new PipelineError(422, "INVALID_DESIGN", "This design cannot be printed.", checked.issues);
    }
    const logos = await findAssets(order.account_id, designAssetIds(design));
    logoHashes = logos.map((logo) => logo.sha256);
    const scored = scoreDesign({
      design,
      fonts: loadAllGlyphFonts(),
      rules: { ...rules, dpi: productConfig.print.dpi },
      assets: assetMeta(logos),
    });
    if (scored.blockers.length > 0) {
      throw new PipelineError(
        422,
        "INVALID_DESIGN",
        "This design cannot be proofed.",
        scored.blockers,
      );
    }
  } else if (!artwork) {
    throw new PipelineError(422, "UPLOAD_REQUIRED", "Upload artwork before creating a proof.");
  }

  try {
    if (design) {
      images = await loadDesignImages({
        accountId: order.account_id,
        design,
        dpi: PROOF_IMAGE_DPI,
        colourMode: productConfig.print.colourMode,
      });
    } else if (artwork) {
      const bytes = await downloadArtwork(artwork);
      const stored = readStoredJobConfig(record.config, 1);
      const shape = stored.shape ?? "rect";
      uploadedDesign = uploadDesign({
        assetId: artwork.id,
        trim: {
          w: stored.widthMm,
          h: stored.heightMm,
          shape,
          ...(shape === "rounded" ? { radius: 4 } : {}),
        },
        bleedMm: productConfig.print.bleedMm,
        art: await measureArtwork(bytes),
      });
      images = {
        [artwork.id]: await preparePrintImage({
          bytes,
          boxWMm: uploadedDesign.elements[0]?.w ?? stored.widthMm,
          boxHMm: uploadedDesign.elements[0]?.h ?? stored.heightMm,
          dpi: PROOF_IMAGE_DPI,
          colourMode: productConfig.print.colourMode,
        }),
      };
    }
  } catch (error) {
    if (error instanceof PrintImageError) {
      throw new PipelineError(422, error.code, error.message);
    }
    throw error;
  }

  let csvRows: IncludedCsvRow[] | null = null;
  const csvMerge = readCsvMerge(record.config);
  if (design && csvMerge) {
    const requiredFields = designFieldNames(design);
    const checkedCsv = validateCsvMerge({
      design,
      fonts: loadAllGlyphFonts(),
      headers: csvMerge.headers,
      rows: csvMerge.rows,
      mapping: csvMerge.mapping,
      requiredFields,
      excludedRowNos: csvMerge.excludedRowNos,
    });
    if (!checkedCsv.ok) {
      throw new PipelineError(
        422,
        "CSV_INVALID",
        checkedCsv.issues[0]?.message ?? "Fix the CSV before creating a proof.",
        checkedCsv.issues,
      );
    }
    csvRows = checkedCsv.included;
  }

  const snapshot: ProofSnapshot = {
    schema: 1,
    artworkSource: record.artwork_source,
    design,
    config: record.config,
    print: productConfig.print,
    // A logo placed before the first save, or copied by a reorder, is not linked
    // to this job, so the design's own logos are added. Duplicates are dropped.
    assetHashes: [
      ...new Set(
        [...assetRows.map((row) => row.sha256), ...logoHashes].filter(
          (value): value is string => typeof value === "string",
        ),
      ),
    ],
    csvRows,
    upload: artwork
      ? {
          assetId: artwork.id,
          sha256: artwork.sha256,
          mime: artwork.mime,
          ...(uploadedDesign ? { design: uploadedDesign } : {}),
        }
      : null,
  };
  const hash = snapshotHash(snapshot);

  const { data: existingProofs } = await supabase
    .from("proofs")
    .select("id, version, status, snapshot_hash")
    .eq("job_id", record.id);
  // Staff can still reissue on purpose; customers get the version they already have.
  if (args.actorRole === "customer") {
    const existing = reusableProof(existingProofs ?? [], hash);
    if (existing) {
      return { proofId: existing.id, version: existing.version, snapshotHash: hash };
    }
  }
  const current = latestProof(existingProofs ?? []);
  const version = (current?.version ?? 0) + 1;

  let previewPath: string | null = null;
  let contactPath: string | null = null;
  const proofDesign = design ?? uploadedDesign;
  if (proofDesign) {
    const firstFields = csvRows?.[0]?.values;
    const png = renderProofPng({
      design: proofDesign,
      images,
      bleedMm: productConfig.print.bleedMm,
      safeMm: productConfig.print.safeMm,
      colourMode: productConfig.print.colourMode,
      fields: firstFields,
    });
    previewPath = `${order.account_id}/${randomUUID()}.png`;
    const uploaded = await supabase.storage
      .from("proofs")
      .upload(previewPath, png.pngBytes, { contentType: "image/png", upsert: false });
    if (uploaded.error) {
      previewPath = null;
    }
    if (design && csvRows && csvRows.length > 0) {
      const sheet = await renderContactSheetPng({
        design,
        images,
        rows: csvRows,
        fields: designFieldNames(design),
        bleedMm: productConfig.print.bleedMm,
        safeMm: productConfig.print.safeMm,
        colourMode: productConfig.print.colourMode,
      });
      contactPath = `${order.account_id}/${randomUUID()}.png`;
      const sheetUp = await supabase.storage
        .from("proofs")
        .upload(contactPath, sheet.pngBytes, { contentType: "image/png", upsert: false });
      if (sheetUp.error) {
        contactPath = null;
      }
    }
  }

  // Only after rendering worked: a failed attempt must not cancel the version the
  // customer already has.
  if (existingProofs && existingProofs.length > 0) {
    await supabase
      .from("proofs")
      .update({ status: "superseded" })
      .eq("job_id", record.id)
      .in("status", ["pending", "approved"]);
  }
  if (record.needs_staff_check) {
    // Issuing the proof is the staff check (D-2).
    await supabase.from("jobs").update({ needs_staff_check: false }).eq("id", record.id);
  }

  const inserted = await supabase
    .from("proofs")
    .insert({
      job_id: record.id,
      version,
      snapshot,
      snapshot_hash: hash,
      preview_paths:
        previewPath || contactPath
          ? { png: previewPath, contactSheet: contactPath }
          : null,
      status: "pending",
      created_by: args.actorId,
      note: args.note ?? null,
    })
    .select("id")
    .single();
  // Two requests at once race for the same version number. The loser returns the
  // winner's version instead of failing.
  if (inserted.error?.code === "23505" && args.actorRole === "customer") {
    const { data: raced } = await supabase
      .from("proofs")
      .select("id, version, status, snapshot_hash")
      .eq("job_id", record.id);
    const existing = reusableProof(raced ?? [], hash);
    if (existing) {
      return { proofId: existing.id, version: existing.version, snapshotHash: hash };
    }
  }
  if (inserted.error || !inserted.data) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not create the proof.");
  }

  // Proof versions may exist while the job is still a quote (SPEC §9.1).
  if (record.stage === "artwork") {
    await advanceJob({
      jobId: record.id,
      to: "proof",
      actor: args.actorRole === "admin" ? "admin" : "system",
      actorId: args.actorId,
      note: `Proof v${version} issued.`,
    });
  }

  const email = await customerEmail(order.placed_by);
  if (email) {
    await queueEmail({
      to: email,
      template: "proof_ready",
      dedupeKey: `job:${record.id}:proof:${version}:ready`,
      text: `Proof v${version} is ready for approval.`,
      actionPath: `/proofs/${inserted.data.id}`,
      actionLabel: "Review the proof",
      orderId: order.id,
      jobId: record.id,
    });
  }

  return { proofId: inserted.data.id, version, snapshotHash: hash };
}

async function customerEmail(userId: string): Promise<string | null> {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data.user?.email) {
    return null;
  }
  return data.user.email;
}
