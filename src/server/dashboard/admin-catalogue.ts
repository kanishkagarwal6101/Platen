import "server-only";

import { z } from "zod";
import { productConfigSchema } from "@/core/catalogue/product-config";
import { designSchema } from "@/core/layout/design";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { PipelineError } from "@/server/pipeline/errors";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const productPatchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  active: z.boolean().optional(),
  config: productConfigSchema.optional(),
});

export const materialPatchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80).optional(),
  ratePerCm2: z.number().int().nonnegative().optional(),
  active: z.boolean().optional(),
});

export const optionPatchSchema = z.object({
  id: z.string().uuid(),
  label: z.string().trim().min(1).max(80).optional(),
  pricePerUnit: z.number().int().nonnegative().optional(),
  isDefault: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const tierPatchSchema = z.object({
  id: z.string().uuid(),
  minQty: z.number().int().min(1).optional(),
  discountBp: z.number().int().min(0).max(9000).optional(),
});

export const templateWriteSchema = z.object({
  productId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  groupName: z.string().trim().min(1).max(80),
  design: designSchema,
  active: z.boolean().optional(),
});

export async function listAdminProducts() {
  const supabase = createServiceSupabase();
  const products = await supabase
    .from("products")
    .select("id, slug, name, config, config_version, active, division_id")
    .order("name");
  throwIfDbUnavailable(products.error);
  const divisions = await supabase.from("divisions").select("id, name");
  throwIfDbUnavailable(divisions.error);
  return (products.data ?? []).map((product) => ({
    ...product,
    divisionName:
      divisions.data?.find((division) => division.id === product.division_id)?.name ?? "",
  }));
}

export async function loadAdminProduct(productId: string) {
  const supabase = createServiceSupabase();
  const product = await supabase
    .from("products")
    .select("id, slug, name, config, config_version, active, division_id")
    .eq("id", productId)
    .maybeSingle();
  throwIfDbUnavailable(product.error);
  if (!product.data) {
    return null;
  }
  const materials = await supabase
    .from("materials")
    .select("id, name, rate_per_cm2, swatch, active")
    .eq("product_id", productId)
    .order("name");
  const options = await supabase
    .from("product_options")
    .select("id, group_key, label, price_per_unit, is_default, active")
    .eq("product_id", productId)
    .order("group_key");
  const tiers = await supabase
    .from("price_tiers")
    .select("id, min_qty, discount_bp")
    .eq("product_id", productId)
    .order("min_qty");
  throwIfDbUnavailable(materials.error);
  throwIfDbUnavailable(options.error);
  throwIfDbUnavailable(tiers.error);
  return {
    product: product.data,
    materials: materials.data ?? [],
    options: options.data ?? [],
    tiers: tiers.data ?? [],
  };
}

export async function updateAdminProduct(
  productId: string,
  input: z.infer<typeof productPatchSchema>,
): Promise<void> {
  const supabase = createServiceSupabase();
  const existing = await supabase
    .from("products")
    .select("id, config_version")
    .eq("id", productId)
    .maybeSingle();
  throwIfDbUnavailable(existing.error);
  if (!existing.data) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const patch: Record<string, unknown> = {};
  if (input.name) {
    patch.name = input.name;
  }
  if (typeof input.active === "boolean") {
    patch.active = input.active;
  }
  if (input.config) {
    patch.config = input.config;
    patch.config_version = existing.data.config_version + 1;
  }
  const updated = await supabase.from("products").update(patch).eq("id", productId);
  throwIfDbUnavailable(updated.error);
  if (updated.error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not update the product.");
  }
}

/** Scoped to the product in the URL, and never reports success for a write that did nothing. */
async function saveCatalogueRow(
  table: "materials" | "product_options" | "price_tiers",
  productId: string,
  rowId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const { data, error } = await createServiceSupabase()
    .from(table)
    .update(patch)
    .eq("id", rowId)
    .eq("product_id", productId)
    .select("id")
    .maybeSingle();
  throwIfDbUnavailable(error);
  if (error?.code === "23505") {
    throw new PipelineError(
      409,
      "DUPLICATE_TIER",
      "Another discount already starts at that quantity.",
    );
  }
  if (error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not save the change.");
  }
  if (!data) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
}

export async function updateAdminMaterial(
  productId: string,
  input: z.infer<typeof materialPatchSchema>,
): Promise<void> {
  const patch: Record<string, unknown> = {};
  if (input.name) patch.name = input.name;
  if (typeof input.ratePerCm2 === "number") patch.rate_per_cm2 = input.ratePerCm2;
  if (typeof input.active === "boolean") patch.active = input.active;
  await saveCatalogueRow("materials", productId, input.id, patch);
}

export async function updateAdminOption(
  productId: string,
  input: z.infer<typeof optionPatchSchema>,
): Promise<void> {
  const patch: Record<string, unknown> = {};
  if (input.label) patch.label = input.label;
  if (typeof input.pricePerUnit === "number") patch.price_per_unit = input.pricePerUnit;
  if (typeof input.isDefault === "boolean") patch.is_default = input.isDefault;
  if (typeof input.active === "boolean") patch.active = input.active;
  await saveCatalogueRow("product_options", productId, input.id, patch);
}

export async function updateAdminTier(
  productId: string,
  input: z.infer<typeof tierPatchSchema>,
): Promise<void> {
  const patch: Record<string, unknown> = {};
  if (typeof input.minQty === "number") patch.min_qty = input.minQty;
  if (typeof input.discountBp === "number") patch.discount_bp = input.discountBp;
  await saveCatalogueRow("price_tiers", productId, input.id, patch);
}

export async function listAdminTemplates() {
  const supabase = createServiceSupabase();
  const templates = await supabase
    .from("templates")
    .select("id, product_id, name, group_name, design, active")
    .order("name");
  throwIfDbUnavailable(templates.error);
  const products = await supabase.from("products").select("id, name, slug");
  throwIfDbUnavailable(products.error);
  return (templates.data ?? []).map((template) => ({
    ...template,
    productName:
      products.data?.find((product) => product.id === template.product_id)?.name ?? "",
    productSlug:
      products.data?.find((product) => product.id === template.product_id)?.slug ?? "",
  }));
}

export async function createAdminTemplate(
  input: z.infer<typeof templateWriteSchema>,
): Promise<{ id: string }> {
  const supabase = createServiceSupabase();
  const inserted = await supabase
    .from("templates")
    .insert({
      product_id: input.productId,
      name: input.name,
      group_name: input.groupName,
      design: input.design,
      active: input.active ?? true,
    })
    .select("id")
    .single();
  throwIfDbUnavailable(inserted.error);
  if (inserted.error || !inserted.data) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not create the template.");
  }
  return { id: inserted.data.id };
}

export async function updateAdminTemplate(
  templateId: string,
  input: Partial<z.infer<typeof templateWriteSchema>>,
): Promise<void> {
  const supabase = createServiceSupabase();
  const existing = await supabase
    .from("templates")
    .select("id")
    .eq("id", templateId)
    .maybeSingle();
  throwIfDbUnavailable(existing.error);
  if (!existing.data) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  const patch: Record<string, unknown> = {};
  if (input.name) patch.name = input.name;
  if (input.groupName) patch.group_name = input.groupName;
  if (input.design) patch.design = input.design;
  if (typeof input.active === "boolean") patch.active = input.active;
  const updated = await supabase.from("templates").update(patch).eq("id", templateId);
  throwIfDbUnavailable(updated.error);
  if (updated.error) {
    throw new PipelineError(500, "SAVE_FAILED", "Could not save the template.");
  }
}

export async function listAdminGallery() {
  const supabase = createServiceSupabase();
  const items = await supabase
    .from("gallery_items")
    .select("id, division_id, title, image_path, specs, is_sample, sort_order")
    .order("sort_order");
  throwIfDbUnavailable(items.error);
  return items.data ?? [];
}

export async function updateGalleryItem(args: {
  id: string;
  title?: string;
  sortOrder?: number;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const patch: Record<string, unknown> = {};
  if (args.title) patch.title = args.title;
  if (typeof args.sortOrder === "number") patch.sort_order = args.sortOrder;
  const updated = await supabase.from("gallery_items").update(patch).eq("id", args.id);
  throwIfDbUnavailable(updated.error);
}
