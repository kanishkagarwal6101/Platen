import type { ProductConfig } from "@/core/catalogue/product-config";
import type {
  CatalogueMaterial,
  CatalogueOption,
  CatalogueTier,
} from "@/core/catalogue/job-config";

export type ShopSettings = {
  currency: string;
  vatRateBp: number;
};

export type CatalogueProduct = {
  id: string;
  slug: string;
  name: string;
  divisionId: string;
  config: ProductConfig;
  configVersion: number;
  materials: CatalogueMaterial[];
  options: CatalogueOption[];
  tiers: CatalogueTier[];
};

export type CatalogueDivision = {
  id: string;
  slug: string;
  name: string;
  code: string;
  description: string;
  sortOrder: number;
  product: CatalogueProduct;
};

export type CatalogueSnapshot = {
  source: "database" | "local-seed";
  settings: ShopSettings;
  divisions: CatalogueDivision[];
};
