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
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8"
    >
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-muted">
          Calculator
        </p>
        <h1 className="mt-2 text-3xl text-ink">Instant price</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Works without an account. Totals include VAT at the shop rate.
        </p>
      </header>
      <InstantCalculator products={products} shop={catalogue.settings} />
    </main>
  );
}
