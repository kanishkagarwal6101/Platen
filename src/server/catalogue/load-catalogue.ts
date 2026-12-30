import "server-only";

import { cache } from "react";
import { z } from "zod";
import { parseProductConfig } from "@/core/catalogue/product-config";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "@/server/env";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { createPublicSupabase } from "@/server/supabase/public-client";
import { localCatalogueSnapshot } from "./local-catalogue";
import { isMissingSchemaError } from "./schema-missing";
import type {
  CatalogueDivision,
  CatalogueProduct,
  CatalogueSnapshot,
  ShopSettings,
} from "./types";

const SEED_SETTINGS: ShopSettings = { currency: "INR", vatRateBp: 2000 };

const divisionRowSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  code: z.string(),
  description: z.string(),
  sort_order: z.number().int(),
  active: z.boolean(),
});

const productRowSchema = z.object({
  id: z.string().uuid(),
  division_id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  config: z.unknown(),
  config_version: z.number().int(),
  active: z.boolean(),
});

const materialRowSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string().uuid(),
  name: z.string(),
  rate_per_cm2: z.number().int(),
  swatch: z.string().nullable(),
  active: z.boolean(),
});

const optionRowSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string().uuid(),
  group_key: z.string(),
  label: z.string(),
  price_per_unit: z.number().int(),
  is_default: z.boolean(),
  active: z.boolean(),
});

const tierRowSchema = z.object({
  product_id: z.string().uuid(),
  min_qty: z.number().int(),
  discount_bp: z.number().int(),
});

const CATALOGUE_TTL_MS = 30_000;
let catalogueMemory: { expiresAt: number; snapshot: CatalogueSnapshot } | null = null;

export const loadCatalogue = cache(async function loadCatalogue(): Promise<CatalogueSnapshot> {
  if (catalogueMemory && catalogueMemory.expiresAt > Date.now()) {
    return catalogueMemory.snapshot;
  }
  const snapshot = await readCatalogue();
  catalogueMemory = { expiresAt: Date.now() + CATALOGUE_TTL_MS, snapshot };
  return snapshot;
});

async function readCatalogue(): Promise<CatalogueSnapshot> {
  if (!getSupabasePublicConfig()) {
    return localCatalogueSnapshot();
  }

  // Public catalogue reads must work in route handlers and in tests that call
  // those handlers without a Next.js cookie store.
  const supabase = createPublicSupabase();
  const [divisions, products, materials, options, tiers, settings] =
    await Promise.all([
      supabase
        .from("divisions")
        .select("id, slug, name, code, description, sort_order, active")
        .eq("active", true)
        .order("sort_order"),
      supabase
        .from("products")
        .select("id, division_id, slug, name, config, config_version, active")
        .eq("active", true),
      supabase
        .from("materials")
        .select("id, product_id, name, rate_per_cm2, swatch, active")
        .eq("active", true),
      supabase
        .from("product_options")
        .select("id, product_id, group_key, label, price_per_unit, is_default, active")
        .eq("active", true),
      supabase.from("price_tiers").select("product_id, min_qty, discount_bp"),
      loadShopSettings(),
    ]);

  const catalogueErrors = [
    divisions.error,
    products.error,
    materials.error,
    options.error,
    tiers.error,
  ];
  if (catalogueErrors.some((error) => isMissingSchemaError(error))) {
    // Keys can be present before migrations. Seed keeps the storefront usable.
    return localCatalogueSnapshot();
  }
  if (catalogueErrors.some((error) => error)) {
    throw new Error("Could not load the catalogue from the database.");
  }

  const divisionRows = z.array(divisionRowSchema).parse(divisions.data ?? []);
  const productRows = z.array(productRowSchema).parse(products.data ?? []);
  const materialRows = z.array(materialRowSchema).parse(materials.data ?? []);
  const optionRows = z.array(optionRowSchema).parse(options.data ?? []);
  const tierRows = z.array(tierRowSchema).parse(tiers.data ?? []);

  const assembled: CatalogueDivision[] = [];
  for (const division of divisionRows) {
    const productRow = productRows.find((row) => row.division_id === division.id);
    if (!productRow) {
      continue;
    }
    const product: CatalogueProduct = {
      id: productRow.id,
      slug: productRow.slug,
      name: productRow.name,
      divisionId: productRow.division_id,
      config: parseProductConfig(productRow.config),
      configVersion: productRow.config_version,
      materials: materialRows
        .filter((row) => row.product_id === productRow.id)
        .map((row) => ({
          id: row.id,
          name: row.name,
          ratePerCm2: row.rate_per_cm2,
          swatch: row.swatch,
        })),
      options: optionRows
        .filter((row) => row.product_id === productRow.id)
        .map((row) => ({
          id: row.id,
          groupKey: row.group_key,
          label: row.label,
          pricePerUnit: row.price_per_unit,
          isDefault: row.is_default,
        })),
      tiers: tierRows
        .filter((row) => row.product_id === productRow.id)
        .map((row) => ({ minQty: row.min_qty, discountBp: row.discount_bp })),
    };
    assembled.push({
      id: division.id,
      slug: division.slug,
      name: division.name,
      code: division.code,
      description: division.description,
      sortOrder: division.sort_order,
      product,
    });
  }

  return { source: "database", settings, divisions: assembled };
}

export async function loadProductBySlug(
  slug: string,
): Promise<{ snapshot: CatalogueSnapshot; division: CatalogueDivision } | undefined> {
  const snapshot = await loadCatalogue();
  const division = snapshot.divisions.find(
    (row) => row.product.slug === slug || row.slug === slug,
  );
  if (!division) {
    return undefined;
  }
  return { snapshot, division };
}

async function loadShopSettings(): Promise<ShopSettings> {
  // Customers have no RLS policy on settings, so VAT is read with the service role.
  if (!getSupabasePublicConfig() || !getSupabaseSecretKey()) {
    return SEED_SETTINGS;
  }
  const supabase = createServiceSupabase();
  const { data, error } = await supabase
    .from("settings")
    .select("key, value")
    .in("key", ["currency", "vat_rate_bp"]);
  if (error && (isMissingSchemaError(error) || error.code === "42501")) {
    // Incomplete grants or missing settings must not blank the shop (D-18, D-32).
    return SEED_SETTINGS;
  }
  if (error || !data) {
    throw new Error("Could not load shop settings from the database.");
  }
  const currencyRow = data.find((row) => row.key === "currency");
  const vatRow = data.find((row) => row.key === "vat_rate_bp");
  const currency =
    typeof currencyRow?.value === "string" ? currencyRow.value : SEED_SETTINGS.currency;
  const vatRateBp =
    typeof vatRow?.value === "number" ? vatRow.value : SEED_SETTINGS.vatRateBp;
  return { currency, vatRateBp };
}
