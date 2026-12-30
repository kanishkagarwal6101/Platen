import Link from "next/link";
import { InstantCalculator } from "@/components/configurator/instant-calculator";
import { SetupPreview } from "@/components/configurator/setup-preview";
import { formatMinor } from "@/core/money";
import { fromPriceGrossMinor } from "@/core/pricing/from-price";
import type { ProductView } from "@/lib/catalogue-view";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";

export default async function HomePage() {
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
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-8">
      <section className="border border-ink/15 bg-surface p-5 sm:p-6">
        <p className="text-sm uppercase tracking-[0.16em] text-muted">
          Setup sheet
        </p>
        <h1 className="mt-2 max-w-3xl text-4xl font-medium text-ink">
          Six print divisions, priced as you type
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted">
          Choose a size, material, and quantity. The total includes VAT. No
          account is needed to configure or price.
        </p>
      </section>

      <section>
        <h2 className="text-xl text-ink">Divisions</h2>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {catalogue.divisions.map((division) => {
            const fromMinor = fromPriceGrossMinor({
              config: division.product.config,
              materials: division.product.materials,
              options: division.product.options,
              tiers: division.product.tiers,
              vatRateBp: catalogue.settings.vatRateBp,
            });
            const size = division.product.config.size;
            return (
              <li key={division.id}>
                <Link
                  href={`/products/${division.product.slug}`}
                  className="flex h-full flex-col border border-ink/15 bg-surface p-4 hover:border-ink/40"
                >
                  <SetupPreview
                    widthMm={size.defaultW}
                    heightMm={size.defaultH}
                    shape={division.product.config.shapes[0] ?? "rect"}
                    config={division.product.config}
                  />
                  <h3 className="mt-3 text-lg text-ink">{division.name}</h3>
                  <p className="mt-1 text-sm text-muted">{division.description}</p>
                  <p className="mt-3 text-sm text-ink">
                    {size.minW}–{size.maxW} × {size.minH}–{size.maxH} mm
                  </p>
                  <p className="mt-1 text-sm text-ink">
                    {fromMinor !== undefined
                      ? `From ${formatMinor(fromMinor, catalogue.settings.currency)}`
                      : "Price on configuration"}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <InstantCalculator
        products={products}
        shop={catalogue.settings}
      />

      <section>
        <h2 className="text-xl text-ink">Sample work</h2>
        <p className="mt-2 text-sm text-muted">
          Engine samples, labelled as such. Gallery pages arrive in a later phase.
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {catalogue.divisions.map((division) => (
            <li
              key={`sample-${division.id}`}
              className="border border-ink/15 bg-surface p-4"
            >
              <p className="text-xs uppercase tracking-[0.14em] text-muted">
                Sample work
              </p>
              <p className="mt-2 text-ink">{division.product.name}</p>
              <p className="mt-1 text-sm text-muted">
                {division.product.config.size.defaultW} ×{" "}
                {division.product.config.size.defaultH} mm ·{" "}
                {division.product.materials[0]?.name}
              </p>
              <Link
                href={`/products/${division.product.slug}`}
                className="mt-3 inline-block text-sm text-ink underline"
              >
                Make one like this
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
