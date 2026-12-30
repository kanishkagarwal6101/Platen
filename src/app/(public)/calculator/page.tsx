import { InstantCalculator } from "@/components/configurator/instant-calculator";
import type { ProductView } from "@/lib/catalogue-view";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";

export default async function CalculatorPage() {
  const catalogue = await loadCatalogue();
  const products: ProductView[] = catalogue.divisions.map((division) => ({
    slug: division.product.slug,
    name: division.product.name,
    divisionName: division.name,
    description: division.description,
    config: division.product.config,
    materials: division.product.materials,
    options: division.product.options,
    tiers: division.product.tiers,
  }));

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pb-24 pt-12"
    >
      <InstantCalculator products={products} shop={catalogue.settings} heading="h1" />
    </main>
  );
}
