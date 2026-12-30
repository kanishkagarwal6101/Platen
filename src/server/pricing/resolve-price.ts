import { z } from "zod";
import {
  defaultOptionIds,
  type JobConfig,
} from "@/core/catalogue/job-config";
import { shapeSchema } from "@/core/catalogue/product-config";
import { priceConfiguredJob } from "@/core/pricing/configure";
import type { CatalogueProduct, ShopSettings } from "@/server/catalogue/types";

export const priceRequestSchema = z.object({
  productSlug: z.string().min(1).max(80),
  widthMm: z.number().int(),
  heightMm: z.number().int(),
  quantity: z.number().int(),
  materialId: z.string().uuid(),
  optionIds: z.array(z.string().uuid()).max(20).optional(),
  shape: shapeSchema.optional(),
});

export type PriceRequest = z.infer<typeof priceRequestSchema>;

export class PriceResolveError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown[];

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message);
    this.name = "PriceResolveError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Re-price from catalogue rates. Client money fields are not part of the schema
 * and are ignored even if a caller sends them.
 */
export function resolvePrice(
  product: CatalogueProduct,
  settings: ShopSettings,
  request: PriceRequest,
) {
  const material = product.materials.find((row) => row.id === request.materialId);
  if (!material) {
    throw new PriceResolveError(
      422,
      "UNKNOWN_MATERIAL",
      "That material is not offered for this product.",
    );
  }

  const optionIds = request.optionIds ?? defaultOptionIds(product.options);
  const allowed = new Set(product.options.map((option) => option.id));
  for (const id of optionIds) {
    if (!allowed.has(id)) {
      throw new PriceResolveError(
        422,
        "UNKNOWN_OPTION",
        "That option is not offered for this product.",
      );
    }
  }

  const groups = new Map<string, number>();
  for (const id of optionIds) {
    const option = product.options.find((row) => row.id === id);
    if (!option) {
      continue;
    }
    groups.set(option.groupKey, (groups.get(option.groupKey) ?? 0) + 1);
  }
  for (const count of groups.values()) {
    if (count > 1) {
      throw new PriceResolveError(
        422,
        "OPTION_GROUP",
        "Choose one option in each group.",
      );
    }
  }

  const shape = request.shape ?? product.config.shapes[0] ?? "rect";
  if (!product.config.shapes.includes(shape)) {
    throw new PriceResolveError(
      422,
      "UNKNOWN_SHAPE",
      "That shape is not offered for this product.",
    );
  }

  const job: JobConfig = {
    widthMm: request.widthMm,
    heightMm: request.heightMm,
    quantity: request.quantity,
    materialId: request.materialId,
    optionIds,
    shape,
    orientation: "as-specified",
  };

  const priced = priceConfiguredJob({
    config: product.config,
    job,
    materials: product.materials,
    options: product.options,
    tiers: product.tiers,
    vatRateBp: settings.vatRateBp,
  });

  if (!priced.ok) {
    throw new PriceResolveError(
      422,
      "OUT_OF_RANGE",
      priced.issues[0]?.message ?? "That configuration is outside the allowed range.",
      priced.issues,
    );
  }

  return {
    productSlug: product.slug,
    currency: settings.currency,
    vatRateBp: settings.vatRateBp,
    configVersion: product.configVersion,
    job,
    price: priced.result,
    nextTier: priced.nextTier ?? null,
    cheaperTier: priced.cheaperTier ?? null,
  };
}
