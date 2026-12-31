import { notFound } from "next/navigation";
import { DesignerLoader } from "@/components/designer/designer-loader";
import { parseDesign } from "@/core/layout/design";
import { defaultJobConfig, storedJobConfig } from "@/core/catalogue/job-config";
import { requireUser } from "@/server/auth/session";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { designAssetIds } from "@/server/assets/stored-artwork";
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
  const job = storedJobConfig(
    jobRow.config,
    jobRow.quantity,
    fallback,
    product.config.shapes,
  );
  const templates = await loadTemplatesForProduct(product.id, product.slug);
  const initialDesign = jobRow.working_design
    ? parseDesign(jobRow.working_design)
    : null;

  const artworkQuery = await supabase
    .from("assets")
    .select("id")
    .eq("job_id", jobRow.id)
    .eq("kind", "artwork")
    .order("created_at", { ascending: false })
    .limit(1);
  const uploadedArtworkId =
    jobRow.artwork_source === "upload" ? (artworkQuery.data?.[0]?.id ?? null) : null;
  const logoIds = initialDesign ? designAssetIds(initialDesign) : [];
  const { data: logos } =
    logoIds.length > 0
      ? await supabase.from("assets").select("id, width_px, height_px").in("id", logoIds)
      : { data: [] };
  const initialAssets: Record<string, { url: string; widthPx: number; heightPx: number }> = {};
  for (const logo of logos ?? []) {
    if (logo.width_px && logo.height_px) {
      initialAssets[logo.id] = {
        url: `/api/v1/assets/${logo.id}/image`,
        widthPx: logo.width_px,
        heightPx: logo.height_px,
      };
    }
  }

  return (
    <>
      {changed ? (
        <p className="mx-3 mt-3 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn">
          {changed} The artwork is loaded. Update the configuration, then ask for a new proof.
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
      initialAssets={initialAssets}
      initialArtworkSource={jobRow.artwork_source === "upload" ? "upload" : "designer"}
      initialArtworkId={uploadedArtworkId}
      justSaved={query.saved === "1"}
    />
    </>
  );
}
