import type { ProductConfig, Shape } from "@/core/catalogue/product-config";
import type {
  CatalogueMaterial,
  CatalogueOption,
  CatalogueTier,
} from "@/core/catalogue/job-config";

/** Serializable catalogue slice passed from server pages into client configurators. */
export type ProductView = {
  slug: string;
  name: string;
  divisionName: string;
  description: string;
  config: ProductConfig;
  materials: CatalogueMaterial[];
  options: CatalogueOption[];
  tiers: CatalogueTier[];
};

export type ShopView = {
  currency: string;
  vatRateBp: number;
};

export type ShapeOption = Shape;
