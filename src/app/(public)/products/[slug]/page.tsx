import { notFound } from "next/navigation";
import { ProductConfigurator } from "@/components/configurator/product-configurator";
import {
  defaultJobConfig,
  parseJobConfigQuery,
} from "@/core/catalogue/job-config";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const found = await loadProductBySlug(slug);
  if (!found) {
    notFound();
  }

  const { snapshot, division } = found;
  const product = division.product;
  const fallback = defaultJobConfig(
    product.config,
    product.materials,
    product.options,
  );
  const initialJob = parseJobConfigQuery(query, fallback, product.config.shapes);

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8"
    >
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-muted">
          {division.name}
        </p>
        <h1 className="mt-2 text-3xl text-ink">{product.name}</h1>
        <p className="mt-2 max-w-2xl text-muted">{division.description}</p>
      </header>
      <ProductConfigurator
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
        shop={snapshot.settings}
        initialJob={initialJob}
      />
    </main>
  );
}
