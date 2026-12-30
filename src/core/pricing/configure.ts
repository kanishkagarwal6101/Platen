import type {
  CatalogueMaterial,
  CatalogueOption,
  CatalogueTier,
  JobConfig,
} from "../catalogue/job-config";
import {
  optionsRateFor,
  sizeRangeIssues,
  type SizeRangeIssue,
} from "../catalogue/job-config";
import type { ProductConfig } from "../catalogue/product-config";
import { priceJob, type PriceJobResult } from "./price-job";
import { discountBpForQuantity, nextTierAfter, type PriceTier } from "./tiers";

export type ConfiguredPrice =
  | {
      ok: true;
      result: PriceJobResult;
      nextTier: PriceTier | undefined;
      cheaperTier:
        | { quantity: number; grossMinor: number; currentGrossMinor: number }
        | undefined;
    }
  | { ok: false; issues: SizeRangeIssue[] };

export function priceConfiguredJob(args: {
  config: ProductConfig;
  job: JobConfig;
  materials: readonly CatalogueMaterial[];
  options: readonly CatalogueOption[];
  tiers: readonly CatalogueTier[];
  vatRateBp: number;
}): ConfiguredPrice {
  const issues = sizeRangeIssues(
    args.config,
    args.job.widthMm,
    args.job.heightMm,
    args.job.quantity,
  );
  const material = args.materials.find((row) => row.id === args.job.materialId);
  if (!material) {
    issues.push({
      field: "widthMm",
      message: "Choose a material that this product offers.",
    });
  }
  if (issues.length > 0 || !material) {
    return { ok: false, issues };
  }

  const discountBp = discountBpForQuantity(args.tiers, args.job.quantity);
  const result = priceJob({
    widthMm: args.job.widthMm,
    heightMm: args.job.heightMm,
    quantity: args.job.quantity,
    baseRate: args.config.baseRate,
    materialRatePerCm2: material.ratePerCm2,
    optionsRate: optionsRateFor(args.options, args.job.optionIds),
    setupFeeMinor: args.config.setupFee,
    discountBp,
    vatRateBp: args.vatRateBp,
  });

  const nextTier = nextTierAfter(args.tiers, args.job.quantity);
  let cheaperTier:
    | { quantity: number; grossMinor: number; currentGrossMinor: number }
    | undefined;
  if (nextTier) {
    const nextDiscount = discountBpForQuantity(args.tiers, nextTier.minQty);
    const nextPrice = priceJob({
      widthMm: args.job.widthMm,
      heightMm: args.job.heightMm,
      quantity: nextTier.minQty,
      baseRate: args.config.baseRate,
      materialRatePerCm2: material.ratePerCm2,
      optionsRate: optionsRateFor(args.options, args.job.optionIds),
      setupFeeMinor: args.config.setupFee,
      discountBp: nextDiscount,
      vatRateBp: args.vatRateBp,
    });
    if (nextPrice.grossMinor < result.grossMinor) {
      cheaperTier = {
        quantity: nextTier.minQty,
        grossMinor: nextPrice.grossMinor,
        currentGrossMinor: result.grossMinor,
      };
    }
  }

  return { ok: true, result, nextTier, cheaperTier };
}
