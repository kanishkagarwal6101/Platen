import "server-only";

import { z } from "zod";
import { parseDesign, type Design } from "@/core/layout/design";
import { seedTemplatesForProduct } from "@/core/layout/seed-templates";
import { getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";
import { isMissingSchemaError } from "@/server/catalogue/schema-missing";

export type CatalogueTemplate = {
  id: string;
  productId: string;
  name: string;
  groupName: string;
  design: Design;
};

const templateRowSchema = z.object({
  id: z.string().uuid(),
  product_id: z.string().uuid(),
  name: z.string(),
  group_name: z.string(),
  design: z.unknown(),
  active: z.boolean(),
});

export async function loadTemplatesForProduct(
  productId: string,
  productSlug: string,
): Promise<CatalogueTemplate[]> {
  if (!getSupabasePublicConfig()) {
    return seedTemplatesForProduct(productSlug).map((row) => ({
      id: row.id,
      productId: row.productId,
      name: row.name,
      groupName: row.groupName,
      design: row.design,
    }));
  }

  const supabase = await createUserSupabase();
  const { data, error } = await supabase
    .from("templates")
    .select("id, product_id, name, group_name, design, active")
    .eq("product_id", productId)
    .eq("active", true);
  if (error && isMissingSchemaError(error)) {
    return seedTemplatesForProduct(productSlug).map((row) => ({
      id: row.id,
      productId: row.productId,
      name: row.name,
      groupName: row.groupName,
      design: row.design,
    }));
  }
  if (error) {
    throw new Error("Could not load templates.");
  }
  const rows = z.array(templateRowSchema).parse(data ?? []);
  return rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    name: row.name,
    groupName: row.group_name,
    design: parseDesign(row.design),
  }));
}
