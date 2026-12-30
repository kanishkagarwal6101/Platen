import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { parseProductConfig } from "@/core/catalogue/product-config";
import {
  csvQuantity,
  csvQuantityIssue,
  designFieldNames,
  parseCsvBytes,
  suggestColumnMapping,
  validateCsvMerge,
  type CsvMergeState,
} from "@/core/csv";
import { parseDesign } from "@/core/layout/design";
import { loadAllGlyphFonts } from "@/server/fonts";
import { PipelineError } from "@/server/pipeline/errors";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { resolvePrice } from "@/server/pricing/resolve-price";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { throwIfSchemaMissing } from "@/server/csv/schema-error";
import { readCsvMerge, withCsvMerge } from "@/core/csv/job-state";

export type AttachCsvInput = {
  jobId: string;
  accountId: string | null;
  actorRole: "customer" | "admin";
  bytes: Uint8Array;
  mapping?: Record<string, string>;
  excludedRowNos?: number[];
  copiesPerRow?: number;
  confirm: boolean;
};

function jobConfigFields(config: unknown): {
  widthMm: number;
  heightMm: number;
  materialId: string;
  optionIds: string[];
  shape?: "rect" | "rounded" | "ellipse";
} {
  const record =
    config && typeof config === "object" ? (config as Record<string, unknown>) : {};
  return {
    widthMm: typeof record.widthMm === "number" ? record.widthMm : 0,
    heightMm: typeof record.heightMm === "number" ? record.heightMm : 0,
    materialId: typeof record.materialId === "string" ? record.materialId : "",
    optionIds: Array.isArray(record.optionIds)
      ? record.optionIds.filter((id): id is string => typeof id === "string")
      : [],
    shape:
      record.shape === "rect" || record.shape === "rounded" || record.shape === "ellipse"
        ? record.shape
        : undefined,
  };
}

export async function attachJobCsv(input: AttachCsvInput) {
  const parsed = parseCsvBytes(input.bytes);
  if (!parsed.ok) {
    throw new PipelineError(422, parsed.code, parsed.message);
  }

  const supabase = createServiceSupabase();
  const jobQuery = await supabase
    .from("jobs")
    .select(
      "id, order_id, product_id, config, quantity, working_design, artwork_source, stage, archived_at",
    )
    .eq("id", input.jobId)
    .maybeSingle();
  throwIfSchemaMissing(jobQuery.error);
  const job = jobQuery.data;
  if (!job || job.archived_at) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  const orderQuery = await supabase
    .from("orders")
    .select("id, account_id, status")
    .eq("id", job.order_id)
    .maybeSingle();
  throwIfSchemaMissing(orderQuery.error);
  const order = orderQuery.data;
  if (!order) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (input.actorRole !== "admin" && order.account_id !== input.accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (job.artwork_source !== "designer" || !job.working_design) {
    throw new PipelineError(422, "DESIGN_REQUIRED", "CSV merge needs a saved design with fields.");
  }
  if (job.stage === "production" || job.stage === "completed") {
    throw new PipelineError(409, "JOB_LOCKED", "This job can no longer take a CSV.");
  }

  const productQuery = await supabase
    .from("products")
    .select("id, slug, config")
    .eq("id", job.product_id)
    .maybeSingle();
  throwIfSchemaMissing(productQuery.error);
  if (!productQuery.data) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const productConfig = parseProductConfig(productQuery.data.config);
  if (!productConfig.variableData) {
    throw new PipelineError(422, "CSV_NOT_OFFERED", "This product does not take a CSV.");
  }

  const design = parseDesign(job.working_design);
  const requiredFields = designFieldNames(design);
  if (requiredFields.length === 0) {
    throw new PipelineError(
      422,
      "FIELDS_REQUIRED",
      "Mark at least one text element as a CSV field.",
    );
  }

  const suggested = suggestColumnMapping(parsed.headers, requiredFields);
  const mapping = input.mapping ?? suggested;
  const copiesPerRow = input.copiesPerRow ?? 1;
  const excludedRowNos = input.excludedRowNos ?? [];

  const validated = validateCsvMerge({
    design,
    fonts: loadAllGlyphFonts(),
    headers: parsed.headers,
    rows: parsed.rows,
    mapping,
    requiredFields,
    excludedRowNos,
  });

  const preview = {
    headers: parsed.headers,
    rowCount: parsed.rows.length,
    requiredFields,
    suggestedMapping: suggested,
    mapping,
    issues: validated.issues,
    warnings: validated.warnings,
    includedCount: validated.included.length,
    copiesPerRow,
    quantity: csvQuantity(validated.included.length, copiesPerRow),
  };

  if (!input.confirm) {
    return { saved: false as const, ...preview };
  }

  if (!validated.ok) {
    throw new PipelineError(
      422,
      "CSV_INVALID",
      validated.issues[0]?.message ?? "Fix the CSV before continuing.",
      validated.issues,
    );
  }
  const quantityIssue = csvQuantityIssue(validated.included.length, copiesPerRow);
  if (quantityIssue) {
    throw new PipelineError(422, "CSV_QUANTITY", quantityIssue);
  }

  const existing = readCsvMerge(job.config);
  if (order.status === "paid" && existing && existing.included.length !== validated.included.length) {
    throw new PipelineError(
      409,
      "CSV_ROW_COUNT",
      "After payment a CSV may be replaced only with the same number of rows.",
    );
  }

  const sha256 = createHash("sha256").update(input.bytes).digest("hex");
  const objectId = randomUUID();
  const path = `${order.account_id}/${objectId}.csv`;
  const uploaded = await supabase.storage
    .from("artwork")
    .upload(path, input.bytes, { contentType: "text/csv", upsert: false });
  if (uploaded.error) {
    throw new PipelineError(500, "CSV_STORE_FAILED", "Could not store the CSV.");
  }

  const assetInsert = await supabase
    .from("assets")
    .insert({
      account_id: order.account_id,
      job_id: job.id,
      kind: "csv",
      path,
      mime: "text/csv",
      bytes: input.bytes.byteLength,
      sha256,
    })
    .select("id")
    .single();
  throwIfSchemaMissing(assetInsert.error);
  if (assetInsert.error || !assetInsert.data) {
    throw new PipelineError(500, "CSV_STORE_FAILED", "Could not record the CSV.");
  }

  const csvMerge: CsvMergeState = {
    assetId: assetInsert.data.id,
    sha256,
    headers: parsed.headers,
    mapping,
    copiesPerRow,
    excludedRowNos,
    rows: parsed.rows,
    included: validated.included,
  };

  const quantity = csvQuantity(validated.included.length, copiesPerRow);
  const stored = jobConfigFields(job.config);
  const catalogue = await loadCatalogue();
  const division = catalogue.divisions.find((row) => row.product.id === job.product_id);
  if (!division) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  if (order.status === "paid") {
    const nextConfig = withCsvMerge(
      job.config && typeof job.config === "object"
        ? (job.config as Record<string, unknown>)
        : {},
      csvMerge,
    );
    const updated = await supabase
      .from("jobs")
      .update({ config: nextConfig })
      .eq("id", job.id);
    throwIfSchemaMissing(updated.error);
    return { saved: true as const, ...preview, quantity: job.quantity, assetId: assetInsert.data.id };
  }

  const priced = resolvePrice(division.product, catalogue.settings, {
    productSlug: division.product.slug,
    widthMm: stored.widthMm,
    heightMm: stored.heightMm,
    quantity,
    materialId: stored.materialId,
    optionIds: stored.optionIds,
    shape: stored.shape,
  });

  const nextConfig = withCsvMerge(
    { ...priced.job } as Record<string, unknown>,
    csvMerge,
  );
  const updated = await supabase
    .from("jobs")
    .update({
      config: nextConfig,
      quantity,
      price_snapshot: priced.price,
      net_minor: priced.price.netMinor,
      vat_minor: priced.price.vatMinor,
      gross_minor: priced.price.grossMinor,
    })
    .eq("id", job.id);
  throwIfSchemaMissing(updated.error);
  if (updated.error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not save the CSV on the job.");
  }

  return {
    saved: true as const,
    ...preview,
    quantity,
    assetId: assetInsert.data.id,
    price: priced.price,
  };
}
