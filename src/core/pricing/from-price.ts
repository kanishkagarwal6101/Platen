import {
  defaultJobConfig,
  type CatalogueMaterial,
  type CatalogueOption,
  type CatalogueTier,
} from "../catalogue/job-config";
import type { ProductConfig } from "../catalogue/product-config";
import { priceConfiguredJob } from "./configure";

/** Default-size, first-material, quantity-1 gross. Display only. */
export function fromPriceGrossMinor(args: {
  config: ProductConfig;
  materials: readonly CatalogueMaterial[];
  options: readonly CatalogueOption[];
  tiers: readonly CatalogueTier[];
  vatRateBp: number;
}): number | undefined {
  if (args.materials.length === 0) {
    return undefined;
  }
  const priced = priceConfiguredJob({
    ...args,
    job: defaultJobConfig(args.config, args.materials, args.options),
  });
  return priced.ok ? priced.result.grossMinor : undefined;
}
