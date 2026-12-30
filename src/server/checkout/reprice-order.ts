import "server-only";

import type { JobConfig } from "@/core/catalogue/job-config";
import { canPayForJob } from "@/core/pipeline/checkout-gate";
import { latestProof } from "@/core/pipeline/unlock";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { hashesMatch } from "@/server/proofs/hash";
import { resolvePrice } from "@/server/pricing/resolve-price";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { PipelineError } from "@/server/pipeline/errors";

export type RepricedJob = {
  jobId: string;
  jobNo: number;
  artworkSource: "designer" | "upload";
  storedGrossMinor: number;
  storedNetMinor: number;
  storedVatMinor: number;
  grossMinor: number;
  netMinor: number;
  vatMinor: number;
  priceChanged: boolean;
  priceSnapshot: unknown;
};

export type RepricedOrder = {
  orderId: string;
  currency: string;
  vatRateBp: number;
  jobs: RepricedJob[];
  netMinor: number;
  vatMinor: number;
  deliveryMinor: number;
  grossMinor: number;
  priceChanged: boolean;
};

function jobConfigFromStored(config: unknown, quantity: number): {
  widthMm: number;
  heightMm: number;
  quantity: number;
  materialId: string;
  optionIds: string[];
  shape?: JobConfig["shape"];
} {
  const record =
    config && typeof config === "object" ? (config as Record<string, unknown>) : {};
  const widthMm = typeof record.widthMm === "number" ? record.widthMm : 0;
  const heightMm = typeof record.heightMm === "number" ? record.heightMm : 0;
  const materialId = typeof record.materialId === "string" ? record.materialId : "";
  const optionIds = Array.isArray(record.optionIds)
    ? record.optionIds.filter((id): id is string => typeof id === "string")
    : [];
  const shape =
    record.shape === "rect" || record.shape === "rounded" || record.shape === "ellipse"
      ? record.shape
      : undefined;
  return {
    widthMm,
    heightMm,
    quantity,
    materialId,
    optionIds,
    shape,
  };
}

/**
 * Re-price every job from catalogue rates. Client totals are never read.
 * Stored job prices are left unchanged until persist is requested.
 */
export async function repriceDraftOrder(
  orderId: string,
  options: { persist: boolean },
): Promise<RepricedOrder> {
  const supabase = createServiceSupabase();
  const catalogue = await loadCatalogue();
  const { data: order } = await supabase
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .maybeSingle();
  if (!order || order.status !== "draft") {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  const { data: jobs } = await supabase
    .from("jobs")
    .select(
      "id, job_no, product_id, config, quantity, net_minor, vat_minor, gross_minor, artwork_source",
    )
    .eq("order_id", orderId)
    .is("archived_at", null)
    .order("job_no");
  if (!jobs || jobs.length === 0) {
    throw new PipelineError(422, "EMPTY_CART", "Add a job before checkout.");
  }

  const repriced: RepricedJob[] = [];
  for (const job of jobs) {
    const division = catalogue.divisions.find((row) => row.product.id === job.product_id);
    if (!division) {
      throw new PipelineError(
        409,
        "PRODUCT_RETIRED",
        "A product in this cart is no longer offered.",
      );
    }
    const stored = jobConfigFromStored(job.config, job.quantity);
    const priced = resolvePrice(division.product, catalogue.settings, {
      productSlug: division.product.slug,
      widthMm: stored.widthMm,
      heightMm: stored.heightMm,
      quantity: stored.quantity,
      materialId: stored.materialId,
      optionIds: stored.optionIds,
      shape: stored.shape,
    });

    const { data: proofs } = await supabase
      .from("proofs")
      .select("version, status, snapshot, snapshot_hash")
      .eq("job_id", job.id);
    const current = latestProof(proofs ?? []);
    const hashOk = Boolean(
      current && hashesMatch(current.snapshot_hash, current.snapshot),
    );
    const { data: assets } = await supabase
      .from("assets")
      .select("id")
      .eq("job_id", job.id)
      .eq("kind", "artwork")
      .limit(1);
    const pay = canPayForJob({
      artworkSource: job.artwork_source,
      latestProof: current
        ? { status: current.status, snapshotHash: current.snapshot_hash }
        : null,
      snapshotHashMatches: hashOk,
      hasUpload: Boolean(assets && assets.length > 0),
    });
    if (!pay.ok) {
      throw new PipelineError(409, pay.code, pay.message);
    }

    repriced.push({
      jobId: job.id,
      jobNo: job.job_no,
      artworkSource: job.artwork_source,
      storedGrossMinor: job.gross_minor,
      storedNetMinor: job.net_minor,
      storedVatMinor: job.vat_minor,
      grossMinor: priced.price.grossMinor,
      netMinor: priced.price.netMinor,
      vatMinor: priced.price.vatMinor,
      priceChanged:
        priced.price.grossMinor !== job.gross_minor ||
        priced.price.netMinor !== job.net_minor,
      priceSnapshot: priced.price,
    });
  }

  const netMinor = repriced.reduce((sum, job) => sum + job.netMinor, 0);
  const vatMinor = repriced.reduce((sum, job) => sum + job.vatMinor, 0);
  const deliveryMinor = 0;
  const grossMinor = netMinor + vatMinor + deliveryMinor;
  const priceChanged = repriced.some((job) => job.priceChanged);

  if (options.persist) {
    for (const job of repriced) {
      await supabase
        .from("jobs")
        .update({
          price_snapshot: job.priceSnapshot,
          net_minor: job.netMinor,
          vat_minor: job.vatMinor,
          gross_minor: job.grossMinor,
        })
        .eq("id", job.jobId);
    }
    await supabase
      .from("orders")
      .update({
        currency: catalogue.settings.currency,
        net_minor: netMinor,
        vat_minor: vatMinor,
        delivery_minor: deliveryMinor,
        gross_minor: grossMinor,
      })
      .eq("id", orderId);
  }

  return {
    orderId,
    currency: catalogue.settings.currency,
    vatRateBp: catalogue.settings.vatRateBp,
    jobs: repriced,
    netMinor,
    vatMinor,
    deliveryMinor,
    grossMinor,
    priceChanged,
  };
}
