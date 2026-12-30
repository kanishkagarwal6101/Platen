import { notFound } from "next/navigation";
import { DesignerLoader } from "@/components/designer/designer-loader";
import { parseDesign } from "@/core/layout/design";
import { parseJobConfigQuery, defaultJobConfig } from "@/core/catalogue/job-config";
import { requireUser } from "@/server/auth/session";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";
import { loadTemplatesForProduct } from "@/server/templates/load-templates";
import { z } from "zod";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export default async function DesignJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ jobId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const { jobId } = await params;
  const query = await searchParams;
  const changed =
    typeof query.changed === "string" && query.changed.length > 0
      ? query.changed
      : null;
  const parsed = idSchema.safeParse(jobId);
  if (!parsed.success) {
    notFound();
  }

  const supabase = await createUserSupabase();
  const { data: jobRow, error } = await supabase
    .from("jobs")
    .select("id, product_id, config, quantity, working_design, artwork_source, archived_at")
    .eq("id", parsed.data)
    .maybeSingle();
  if (error || !jobRow || jobRow.archived_at) {
    notFound();
  }

  const catalogue = await loadCatalogue();
  const division = catalogue.divisions.find(
    (row) => row.product.id === jobRow.product_id,
  );
  if (!division) {
    notFound();
  }
  const product = division.product;
  const fallback = defaultJobConfig(
    product.config,
    product.materials,
    product.options,
  );
  const configRecord =
    jobRow.config && typeof jobRow.config === "object"
      ? (jobRow.config as Record<string, unknown>)
      : {};
  const job = parseJobConfigQuery(
    {
      w: String(configRecord.widthMm ?? fallback.widthMm),
      h: String(configRecord.heightMm ?? fallback.heightMm),
      qty: String(jobRow.quantity),
      material:
        typeof configRecord.materialId === "string"
          ? configRecord.materialId
          : fallback.materialId,
      shape:
        typeof configRecord.shape === "string" ? configRecord.shape : fallback.shape,
    },
    fallback,
    product.config.shapes,
  );
  const templates = await loadTemplatesForProduct(product.id, product.slug);
  const initialDesign = jobRow.working_design
    ? parseDesign(jobRow.working_design)
    : null;

  return (
    <>
      {changed ? (
        <p className="mx-3 mt-3 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn">
          {changed} The artwork is loaded. Update the configuration, then request a new approval preview.
        </p>
      ) : null}
    <DesignerLoader
      product={{
        slug: product.slug,
        name: product.name,
        divisionName: division.name,
        description: division.description,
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
      signedIn
      supabaseConfigured={Boolean(getSupabasePublicConfig())}
      jobId={jobRow.id}
      initialDesign={initialDesign}
    />
    </>
  );
}
