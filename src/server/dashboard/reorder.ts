import "server-only";

import { parseProductConfig } from "@/core/catalogue/product-config";
import {
  readStoredJobConfig,
  reorderCompatibility,
} from "@/core/dashboard/reorder-compat";
import { parseDesign } from "@/core/layout/design";
import { latestProof } from "@/core/pipeline/unlock";
import type { ProofSnapshot } from "@/core/proofs/canonical";
import { readCsvMerge, withCsvMerge } from "@/core/csv/job-state";
import { csvQuantity } from "@/core/csv/validate";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { PipelineError } from "@/server/pipeline/errors";
import { hashesMatch, snapshotHash } from "@/server/proofs/hash";
import { resolvePrice } from "@/server/pricing/resolve-price";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export type ReorderResult = {
  jobId: string;
  orderId: string;
  next: "checkout" | "configurator";
  priceChanged: boolean;
  oldGrossMinor: number;
  newGrossMinor: number;
  changes: string[];
  carriedOver: boolean;
};

type SourceJob = {
  id: string;
  order_id: string;
  product_id: string;
  config: unknown;
  quantity: number;
  artwork_source: "designer" | "upload";
  working_design: unknown;
  gross_minor: number;
};

export async function reorderFromJob(args: {
  userId: string;
  accountId: string;
  jobId: string;
  quantity?: number;
}): Promise<ReorderResult> {
  const supabase = createServiceSupabase();
  const jobQuery = await supabase
    .from("jobs")
    .select(
      "id, order_id, product_id, config, quantity, artwork_source, working_design, gross_minor",
    )
    .eq("id", args.jobId)
    .maybeSingle();
  throwIfDbUnavailable(jobQuery.error);
  if (!jobQuery.data) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const job = jobQuery.data as SourceJob;
  await assertAccountOwnsOrder(job.order_id, args.accountId);

  const proofsQuery = await supabase
    .from("proofs")
    .select("id, version, status, snapshot, snapshot_hash")
    .eq("job_id", job.id);
  throwIfDbUnavailable(proofsQuery.error);
  const current = latestProof(proofsQuery.data ?? []);
  if (
    !current ||
    current.status !== "approved" ||
    !hashesMatch(current.snapshot_hash, current.snapshot)
  ) {
    throw new PipelineError(
      409,
      "PROOF_NOT_APPROVED",
      "Reorder needs an approved proof whose hash still matches.",
    );
  }

  const { data: originalDecision } = await supabase
    .from("proof_decisions")
    .select("id")
    .eq("proof_id", current.id)
    .in("decision", ["approved", "carried_over"])
    .order("decided_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return createReorderJob({
    userId: args.userId,
    accountId: args.accountId,
    sourceJob: job,
    snapshot: current.snapshot as ProofSnapshot,
    snapshotHash: current.snapshot_hash,
    originalDecisionId: originalDecision?.id ?? null,
    sourceOrderId: job.order_id,
    quantity: args.quantity,
    carryApproval: true,
  });
}

export async function reorderFromDesign(args: {
  userId: string;
  accountId: string;
  designId: string;
  quantity?: number;
}): Promise<ReorderResult> {
  const supabase = createServiceSupabase();
  const designQuery = await supabase
    .from("saved_designs")
    .select("id, account_id, product_id, config, design, source_proof_id")
    .eq("id", args.designId)
    .maybeSingle();
  throwIfDbUnavailable(designQuery.error);
  if (!designQuery.data || designQuery.data.account_id !== args.accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  if (designQuery.data.source_proof_id) {
    const { data: proof } = await supabase
      .from("proofs")
      .select("id, job_id, status, snapshot, snapshot_hash")
      .eq("id", designQuery.data.source_proof_id)
      .maybeSingle();
    if (
      proof &&
      proof.status === "approved" &&
      hashesMatch(proof.snapshot_hash, proof.snapshot)
    ) {
      return reorderFromJob({
        userId: args.userId,
        accountId: args.accountId,
        jobId: proof.job_id,
        quantity: args.quantity,
      });
    }
  }

  const sourceJob: SourceJob = {
    id: designQuery.data.id,
    order_id: "",
    product_id: designQuery.data.product_id,
    config: designQuery.data.config,
    quantity:
      designQuery.data.config &&
      typeof designQuery.data.config === "object" &&
      typeof (designQuery.data.config as { quantity?: unknown }).quantity === "number"
        ? (designQuery.data.config as { quantity: number }).quantity
        : 1,
    artwork_source: "designer",
    working_design: designQuery.data.design,
    gross_minor: 0,
  };

  return createReorderJob({
    userId: args.userId,
    accountId: args.accountId,
    sourceJob,
    snapshot: null,
    snapshotHash: null,
    originalDecisionId: null,
    sourceOrderId: null,
    quantity: args.quantity,
    carryApproval: false,
  });
}

async function createReorderJob(args: {
  userId: string;
  accountId: string;
  sourceJob: SourceJob;
  snapshot: ProofSnapshot | null;
  snapshotHash: string | null;
  originalDecisionId: string | null;
  sourceOrderId: string | null;
  quantity?: number;
  carryApproval: boolean;
}): Promise<ReorderResult> {
  const supabase = createServiceSupabase();
  const catalogue = await loadCatalogue();
  const productQuery = await supabase
    .from("products")
    .select("id, slug, name, config, active")
    .eq("id", args.sourceJob.product_id)
    .maybeSingle();
  throwIfDbUnavailable(productQuery.error);
  const productRow = productQuery.data;
  if (!productRow) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  const snapshotConfig = args.snapshot?.config ?? args.sourceJob.config;
  const snapshotDesign = args.snapshot?.design ?? args.sourceJob.working_design;
  const csvMerge = readCsvMerge(snapshotConfig);
  const storedQty = csvMerge
    ? csvQuantity(csvMerge.included.length, csvMerge.copiesPerRow)
    : (args.quantity ?? args.sourceJob.quantity);
  const stored = readStoredJobConfig(snapshotConfig, storedQty);

  const materialsQuery = await supabase
    .from("materials")
    .select("id")
    .eq("product_id", productRow.id)
    .eq("active", true);
  const optionsQuery = await supabase
    .from("product_options")
    .select("id")
    .eq("product_id", productRow.id)
    .eq("active", true);
  throwIfDbUnavailable(materialsQuery.error);
  throwIfDbUnavailable(optionsQuery.error);

  const productConfig = parseProductConfig(productRow.config);
  const compat = reorderCompatibility(stored, {
    productActive: productRow.active,
    config: productConfig,
    materialIds: (materialsQuery.data ?? []).map((row) => row.id),
    optionIds: (optionsQuery.data ?? []).map((row) => row.id),
  });

  const division = catalogue.divisions.find(
    (row) => row.product.id === productRow.id,
  );
  const orderId = await draftOrderId(
    supabase,
    args.accountId,
    args.userId,
    catalogue.settings.currency,
    args.sourceOrderId,
  );
  const jobNo = await nextJobNo(supabase, orderId);

  let pricedGross = args.sourceJob.gross_minor;
  let pricedNet = 0;
  let pricedVat = 0;
  let priceSnapshot: unknown = {};
  let jobConfig: Record<string, unknown> =
    snapshotConfig && typeof snapshotConfig === "object"
      ? { ...(snapshotConfig as Record<string, unknown>) }
      : {};

  if (division && compat.ok) {
    const priced = resolvePrice(division.product, catalogue.settings, {
      productSlug: division.product.slug,
      widthMm: stored.widthMm,
      heightMm: stored.heightMm,
      quantity: stored.quantity,
      materialId: stored.materialId,
      optionIds: stored.optionIds,
      shape: stored.shape,
    });
    pricedGross = priced.price.grossMinor;
    pricedNet = priced.price.netMinor;
    pricedVat = priced.price.vatMinor;
    priceSnapshot = priced.price;
    jobConfig = withCsvMerge({ ...priced.job } as Record<string, unknown>, csvMerge);
  }

  const design =
    snapshotDesign && args.sourceJob.artwork_source === "designer"
      ? parseDesign(snapshotDesign)
      : snapshotDesign;

  const inserted = await supabase
    .from("jobs")
    .insert({
      order_id: orderId,
      job_no: jobNo,
      product_id: args.sourceJob.product_id,
      config: jobConfig,
      quantity: stored.quantity,
      price_snapshot: priceSnapshot,
      net_minor: pricedNet,
      vat_minor: pricedVat,
      gross_minor: pricedGross,
      artwork_source: args.sourceJob.artwork_source,
      working_design: design,
      stage: "quote",
      needs_staff_check: args.sourceJob.artwork_source === "upload",
    })
    .select("id")
    .single();
  throwIfDbUnavailable(inserted.error);
  if (inserted.error || !inserted.data) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not create the reorder job.");
  }

  await copyJobAssets(args.sourceJob.id, inserted.data.id, args.accountId);

  await supabase.from("job_events").insert({
    job_id: inserted.data.id,
    actor_id: args.userId,
    type: "reordered",
    from_stage: null,
    to_stage: "quote",
    note: args.carryApproval
      ? "Reorder from an approved snapshot."
      : "Reused a saved design. A new proof still needs approval.",
  });

  const canCarry =
    args.carryApproval &&
    compat.ok &&
    args.snapshot !== null &&
    args.snapshotHash !== null;

  if (canCarry && args.snapshot && args.snapshotHash) {
    // D-12: copy the approved snapshot as v1 and record carried_over. The gate stays closed until this proof is approved and the hash matches.
    const proofInsert = await supabase
      .from("proofs")
      .insert({
        job_id: inserted.data.id,
        version: 1,
        snapshot: args.snapshot,
        snapshot_hash: args.snapshotHash,
        status: "approved",
        created_by: args.userId,
        note: "Carried over from the previous approved proof.",
      })
      .select("id")
      .single();
    throwIfDbUnavailable(proofInsert.error);
    if (proofInsert.error || !proofInsert.data) {
      throw new PipelineError(500, "SAVE_FAILED", "Could not carry the approved proof.");
    }
    if (!hashesMatch(args.snapshotHash, args.snapshot)) {
      throw new PipelineError(409, "HASH_MISMATCH", "The proof hash does not match.");
    }
    await supabase.from("proof_decisions").insert({
      proof_id: proofInsert.data.id,
      decision: "carried_over",
      decided_by: args.userId,
      snapshot_hash: args.snapshotHash,
      original_decision_id: args.originalDecisionId,
    });
  }

  return {
    jobId: inserted.data.id,
    orderId,
    next: compat.ok && canCarry ? "checkout" : "configurator",
    priceChanged: pricedGross !== args.sourceJob.gross_minor,
    oldGrossMinor: args.sourceJob.gross_minor,
    newGrossMinor: pricedGross,
    changes: compat.ok ? [] : compat.changes,
    carriedOver: canCarry,
  };
}

async function assertAccountOwnsOrder(orderId: string, accountId: string) {
  const supabase = createServiceSupabase();
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, account_id, status")
    .eq("id", orderId)
    .maybeSingle();
  throwIfDbUnavailable(error);
  if (!order || order.account_id !== accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
}

async function copyJobAssets(fromJobId: string, toJobId: string, accountId: string) {
  if (!fromJobId) {
    return;
  }
  const supabase = createServiceSupabase();
  const { data: assets } = await supabase
    .from("assets")
    .select("kind, path, mime, bytes, width_px, height_px, sha256")
    .eq("job_id", fromJobId)
    .eq("account_id", accountId);
  for (const asset of assets ?? []) {
    await supabase.from("assets").insert({
      account_id: accountId,
      job_id: toJobId,
      kind: asset.kind,
      path: asset.path,
      mime: asset.mime,
      bytes: asset.bytes,
      width_px: asset.width_px,
      height_px: asset.height_px,
      sha256: asset.sha256,
    });
  }
}

async function draftOrderId(
  supabase: ReturnType<typeof createServiceSupabase>,
  accountId: string,
  userId: string,
  currency: string,
  reorderedFrom: string | null,
): Promise<string> {
  const existing = await supabase
    .from("orders")
    .select("id")
    .eq("account_id", accountId)
    .eq("status", "draft")
    .maybeSingle();
  if (existing.data?.id) {
    if (reorderedFrom) {
      await supabase
        .from("orders")
        .update({ reordered_from: reorderedFrom })
        .eq("id", existing.data.id);
    }
    return existing.data.id;
  }
  const created = await supabase
    .from("orders")
    .insert({
      account_id: accountId,
      placed_by: userId,
      status: "draft",
      currency,
      reordered_from: reorderedFrom,
    })
    .select("id")
    .single();
  throwIfDbUnavailable(created.error);
  if (created.error || !created.data) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not open a draft order.");
  }
  return created.data.id;
}

async function nextJobNo(
  supabase: ReturnType<typeof createServiceSupabase>,
  orderId: string,
): Promise<number> {
  const { data } = await supabase
    .from("jobs")
    .select("job_no")
    .eq("order_id", orderId)
    .order("job_no", { ascending: false })
    .limit(1);
  const current = data?.[0]?.job_no;
  return typeof current === "number" ? current + 1 : 1;
}

export async function changeReorderQuantity(args: {
  accountId: string;
  userId: string;
  jobId: string;
  quantity: number;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, order_id, product_id, config, quantity, stage, artwork_source")
    .eq("id", args.jobId)
    .maybeSingle();
  throwIfDbUnavailable(error);
  if (!job) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  await assertAccountOwnsOrder(job.order_id, args.accountId);
  const { data: order } = await supabase
    .from("orders")
    .select("status")
    .eq("id", job.order_id)
    .maybeSingle();
  if (!order || order.status !== "draft" || job.stage !== "quote") {
    throw new PipelineError(409, "JOB_LOCKED", "Quantity can change only before payment.");
  }
  const csvMerge = readCsvMerge(job.config);
  if (csvMerge) {
    throw new PipelineError(
      409,
      "CSV_LOCKED",
      "CSV jobs keep their rows. Upload a new CSV to change quantity.",
    );
  }

  const catalogue = await loadCatalogue();
  const division = catalogue.divisions.find((row) => row.product.id === job.product_id);
  if (!division) {
    throw new PipelineError(409, "PRODUCT_RETIRED", "This product is no longer offered.");
  }
  const stored = readStoredJobConfig(job.config, args.quantity);
  const priced = resolvePrice(division.product, catalogue.settings, {
    productSlug: division.product.slug,
    widthMm: stored.widthMm,
    heightMm: stored.heightMm,
    quantity: args.quantity,
    materialId: stored.materialId,
    optionIds: stored.optionIds,
    shape: stored.shape,
  });

  await supabase
    .from("jobs")
    .update({
      config: withCsvMerge({ ...priced.job } as Record<string, unknown>, csvMerge),
      quantity: priced.job.quantity,
      price_snapshot: priced.price,
      net_minor: priced.price.netMinor,
      vat_minor: priced.price.vatMinor,
      gross_minor: priced.price.grossMinor,
    })
    .eq("id", job.id);

  const { data: proofs } = await supabase
    .from("proofs")
    .select("id, version, status, snapshot, snapshot_hash")
    .eq("job_id", job.id);
  const current = latestProof(proofs ?? []);
  if (current?.status === "approved" && current.snapshot && typeof current.snapshot === "object") {
    const snapshot = {
      ...(current.snapshot as ProofSnapshot),
      config: withCsvMerge({ ...priced.job } as Record<string, unknown>, csvMerge),
    };
    const hash = snapshotHash(snapshot);
    await supabase.from("proofs").update({ status: "superseded" }).eq("id", current.id);
    const inserted = await supabase
      .from("proofs")
      .insert({
        job_id: job.id,
        version: current.version + 1,
        snapshot,
        snapshot_hash: hash,
        status: "approved",
        created_by: args.userId,
        note: "Quantity changed. Artwork hash is unchanged; approval carried over.",
      })
      .select("id")
      .single();
    if (inserted.data) {
      await supabase.from("proof_decisions").insert({
        proof_id: inserted.data.id,
        decision: "carried_over",
        decided_by: args.userId,
        snapshot_hash: hash,
      });
    }
  }
}
