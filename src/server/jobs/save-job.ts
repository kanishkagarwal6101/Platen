import "server-only";

import { z } from "zod";
import { designSchema, parseDesign, type Design } from "@/core/layout/design";
import { validateDesign } from "@/core/constraints/validate-design";
import { scoreDesign } from "@/core/preflight/score-design";
import { shapeSchema } from "@/core/catalogue/product-config";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { loadAllGlyphFonts } from "@/server/fonts";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import {
  PriceResolveError,
  resolvePrice,
} from "@/server/pricing/resolve-price";
import { readCsvMerge, withCsvMerge } from "@/core/csv/job-state";
import { csvQuantity } from "@/core/csv/validate";

export const jobWriteSchema = z.object({
  productSlug: z.string().min(1).max(80),
  widthMm: z.number().int(),
  heightMm: z.number().int(),
  quantity: z.number().int(),
  materialId: z.string().uuid(),
  optionIds: z.array(z.string().uuid()).max(20).optional(),
  shape: shapeSchema.optional(),
  artworkSource: z.enum(["designer", "upload"]),
  design: designSchema.optional(),
  placeholders: z.record(z.string(), z.string()).optional(),
});

export type JobWriteInput = z.infer<typeof jobWriteSchema>;

export class JobWriteError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown[];

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message);
    this.name = "JobWriteError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function constraintRules(product: {
  config: { print: { safeMm: number; keepouts: { anchor: "tl" | "tr" | "bl" | "br"; dx: number; dy: number; w: number; h: number }[] } };
}) {
  return {
    safeMm: product.config.print.safeMm,
    keepouts: product.config.print.keepouts,
  };
}

export async function createQuoteJob(args: {
  userId: string;
  accountId: string;
  input: JobWriteInput;
}): Promise<{ jobId: string; orderId: string }> {
  const found = await loadProductBySlug(args.input.productSlug);
  if (!found) {
    throw new JobWriteError(404, "NOT_FOUND", "Not found.");
  }
  const priced = resolveOrThrow(found.division.product, found.snapshot.settings, args.input);
  const design = args.input.design ? parseDesign(args.input.design) : null;
  if (args.input.artworkSource === "designer") {
    if (!design) {
      throw new JobWriteError(422, "DESIGN_REQUIRED", "Save a design with the job.");
    }
    assertDesign(design, found.division.product, args.input.placeholders);
  }

  const supabase = createServiceSupabase();
  const orderId = await draftOrderId(supabase, args.accountId, args.userId, found.snapshot.settings.currency);
  const jobNo = await nextJobNo(supabase, orderId);

  const { data, error } = await supabase
    .from("jobs")
    .insert({
      order_id: orderId,
      job_no: jobNo,
      product_id: found.division.product.id,
      config: priced.job,
      quantity: priced.job.quantity,
      price_snapshot: priced.price,
      net_minor: priced.price.netMinor,
      vat_minor: priced.price.vatMinor,
      gross_minor: priced.price.grossMinor,
      artwork_source: args.input.artworkSource,
      working_design: design,
      stage: "quote",
      needs_staff_check: args.input.artworkSource === "upload",
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new JobWriteError(500, "SAVE_FAILED", "Could not save the job.");
  }

  await supabase.from("job_events").insert({
    job_id: data.id,
    actor_id: args.userId,
    type: "created",
    from_stage: null,
    to_stage: "quote",
    note: "Quote created from the designer.",
  });

  return { jobId: data.id, orderId };
}

export async function updateQuoteJob(args: {
  userId: string;
  accountId: string;
  jobId: string;
  input: JobWriteInput;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, order_id, stage, product_id, artwork_source, config, quantity, archived_at")
    .eq("id", args.jobId)
    .maybeSingle();
  if (error || !job || job.archived_at) {
    throw new JobWriteError(404, "NOT_FOUND", "Not found.");
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, account_id, status")
    .eq("id", job.order_id)
    .maybeSingle();
  if (!order || order.account_id !== args.accountId) {
    throw new JobWriteError(404, "NOT_FOUND", "Not found.");
  }
  const artworkOnly =
    order.status === "paid" && (job.stage === "artwork" || job.stage === "quote");
  if (!(job.stage === "quote" && order.status === "draft") && !artworkOnly) {
    throw new JobWriteError(409, "JOB_LOCKED", "This job can no longer be edited.");
  }

  const found = await loadProductBySlug(args.input.productSlug);
  if (!found || found.division.product.id !== job.product_id) {
    throw new JobWriteError(404, "NOT_FOUND", "Not found.");
  }
  const csvMerge = readCsvMerge(job.config);
  const quantity =
    csvMerge && !artworkOnly
      ? csvQuantity(csvMerge.included.length, csvMerge.copiesPerRow)
      : args.input.quantity;
  const priced = resolveOrThrow(found.division.product, found.snapshot.settings, {
    ...args.input,
    quantity,
  });
  const design = args.input.design ? parseDesign(args.input.design) : null;
  if (job.artwork_source === "designer" || args.input.artworkSource === "designer") {
    if (!design) {
      throw new JobWriteError(422, "DESIGN_REQUIRED", "Save a design with the job.");
    }
    assertDesign(design, found.division.product, args.input.placeholders);
  }

  const nextConfig = withCsvMerge({ ...priced.job } as Record<string, unknown>, csvMerge);

  const { error: updateError } = await supabase
    .from("jobs")
    .update(
      artworkOnly
        ? {
            artwork_source: args.input.artworkSource,
            working_design: design,
            needs_staff_check: args.input.artworkSource === "upload",
          }
        : {
            config: nextConfig,
            quantity: priced.job.quantity,
            price_snapshot: priced.price,
            net_minor: priced.price.netMinor,
            vat_minor: priced.price.vatMinor,
            gross_minor: priced.price.grossMinor,
            artwork_source: args.input.artworkSource,
            working_design: design,
            needs_staff_check: args.input.artworkSource === "upload",
          },
    )
    .eq("id", args.jobId);
  if (updateError) {
    throw new JobWriteError(500, "SAVE_FAILED", "Could not save the job.");
  }
}

function resolveOrThrow(
  product: Parameters<typeof resolvePrice>[0],
  settings: Parameters<typeof resolvePrice>[1],
  input: JobWriteInput,
) {
  try {
    return resolvePrice(product, settings, input);
  } catch (error) {
    if (error instanceof PriceResolveError) {
      throw new JobWriteError(error.status, error.code, error.message, error.details);
    }
    throw error;
  }
}

function assertDesign(
  design: Design,
  product: {
    config: {
      print: {
        safeMm: number;
        dpi: number;
        keepouts: { anchor: "tl" | "tr" | "bl" | "br"; dx: number; dy: number; w: number; h: number }[];
      };
    };
  },
  placeholders: Record<string, string> | undefined,
) {
  const rules = constraintRules(product);
  const checked = validateDesign(design, rules);
  if (!checked.ok) {
    throw new JobWriteError(
      422,
      "INVALID_DESIGN",
      "This design cannot be printed.",
      checked.issues,
    );
  }
  const scored = scoreDesign({
    design,
    fonts: loadAllGlyphFonts(),
    rules: { ...rules, dpi: product.config.print.dpi },
    placeholders,
  });
  const fitBlockers = scored.blockers.filter(
    (item) =>
      item.code === "FIT_OVERFLOW" ||
      item.code === "MISSING_GLYPH" ||
      item.code === "UNKNOWN_FONT" ||
      item.code === "EMPTY_DESIGN",
  );
  if (fitBlockers.length > 0) {
    throw new JobWriteError(
      422,
      "INVALID_DESIGN",
      "This design cannot be printed.",
      fitBlockers,
    );
  }
}

async function draftOrderId(
  supabase: ReturnType<typeof createServiceSupabase>,
  accountId: string,
  userId: string,
  currency: string,
): Promise<string> {
  const existing = await supabase
    .from("orders")
    .select("id")
    .eq("account_id", accountId)
    .eq("status", "draft")
    .maybeSingle();
  if (existing.data?.id) {
    // A draft opened before the INR switch must not keep charging in GBP.
    await supabase.from("orders").update({ currency }).eq("id", existing.data.id);
    return existing.data.id;
  }
  const created = await supabase
    .from("orders")
    .insert({
      account_id: accountId,
      placed_by: userId,
      status: "draft",
      currency,
    })
    .select("id")
    .single();
  if (created.error || !created.data) {
    throw new JobWriteError(500, "SAVE_FAILED", "Could not open a draft order.");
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
