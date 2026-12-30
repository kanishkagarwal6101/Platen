import "server-only";

import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { resolvePrice } from "@/server/pricing/resolve-price";
import { createServiceSupabase } from "@/server/supabase/admin-client";

/**
 * Draft carts keep the currency and totals from the moment each job was saved.
 * After a shop currency change, re-price from current catalogue rates so the
 * cart never shows one currency while checkout charges another.
 */
export async function refreshDraftCartPrices(orderId: string): Promise<void> {
  const supabase = createServiceSupabase();
  const catalogue = await loadCatalogue();
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, currency")
    .eq("id", orderId)
    .maybeSingle();
  if (!order || order.status !== "draft") {
    return;
  }

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id, product_id, config, quantity, gross_minor, net_minor, vat_minor")
    .eq("order_id", orderId);
  if (!jobs || jobs.length === 0) {
    if (order.currency !== catalogue.settings.currency) {
      await supabase
        .from("orders")
        .update({ currency: catalogue.settings.currency })
        .eq("id", orderId);
    }
    return;
  }

  let netMinor = 0;
  let vatMinor = 0;
  let changed = order.currency !== catalogue.settings.currency;

  for (const job of jobs) {
    const division = catalogue.divisions.find((row) => row.product.id === job.product_id);
    if (!division) {
      continue;
    }
    const record =
      job.config && typeof job.config === "object"
        ? (job.config as Record<string, unknown>)
        : {};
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
    if (widthMm < 1 || heightMm < 1 || !materialId) {
      continue;
    }
    const priced = resolvePrice(division.product, catalogue.settings, {
      productSlug: division.product.slug,
      widthMm,
      heightMm,
      quantity: job.quantity,
      materialId,
      optionIds,
      shape,
    });
    netMinor += priced.price.netMinor;
    vatMinor += priced.price.vatMinor;
    if (
      priced.price.grossMinor !== job.gross_minor ||
      priced.price.netMinor !== job.net_minor ||
      priced.price.vatMinor !== job.vat_minor
    ) {
      changed = true;
      await supabase
        .from("jobs")
        .update({
          price_snapshot: priced.price,
          net_minor: priced.price.netMinor,
          vat_minor: priced.price.vatMinor,
          gross_minor: priced.price.grossMinor,
        })
        .eq("id", job.id);
    }
  }

  if (changed) {
    await supabase
      .from("orders")
      .update({
        currency: catalogue.settings.currency,
        net_minor: netMinor,
        vat_minor: vatMinor,
        delivery_minor: 0,
        gross_minor: netMinor + vatMinor,
      })
      .eq("id", orderId);
  }
}
