import { notFound } from "next/navigation";
import { DesignerLoader } from "@/components/designer/designer-loader";
import {
  defaultJobConfig,
  parseJobConfigQuery,
} from "@/core/catalogue/job-config";
import { getOptionalUser } from "@/server/auth/session";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { getSupabasePublicConfig } from "@/server/env";
import { loadTemplatesForProduct } from "@/server/templates/load-templates";

export const dynamic = "force-dynamic";

export default async function DesignDraftPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const slug = typeof query.product === "string" ? query.product : "labels-stickers";
  const found = await loadProductBySlug(slug);
  if (!found) {
    notFound();
  }
  const product = found.division.product;
  const fallback = defaultJobConfig(
    product.config,
    product.materials,
    product.options,
  );
  const job = parseJobConfigQuery(query, fallback, product.config.shapes);
  const templates = await loadTemplatesForProduct(product.id, product.slug);
  const user = await getOptionalUser();

  return (
    <DesignerLoader
      product={{
        slug: product.slug,
        name: product.name,
        divisionName: found.division.name,
        description: found.division.description,
        config: product.config,
        materials: product.materials,
        options: product.options,
        tiers: product.tiers,
      }}
      job={job}
      templates={templates.map((template) => ({
        id: template.id,
        name: template.name,
        groupName: template.groupName,
        design: template.design,
      }))}
      signedIn={Boolean(user)}
      supabaseConfigured={Boolean(getSupabasePublicConfig())}
    />
  );
}
