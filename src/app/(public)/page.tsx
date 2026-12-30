import Link from "next/link";
import { InstantCalculator } from "@/components/configurator/instant-calculator";
import { GalleryCard } from "@/components/gallery/gallery-card";
import { SetupPreview } from "@/components/configurator/setup-preview";
import { formatMinor } from "@/core/money";
import { fromPriceGrossMinor } from "@/core/pricing/from-price";
import type { ProductView } from "@/lib/catalogue-view";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { loadGallery } from "@/server/gallery/load-gallery";

export default async function HomePage() {
  const catalogue = await loadCatalogue();
  const gallery = await loadGallery();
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
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-8"
    >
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
            const sample = gallery.find((item) => item.divisionId === division.id);
            return (
              <li key={division.id}>
                <Link
                  href={`/products/${division.product.slug}`}
                  className="flex h-full flex-col border border-ink/15 bg-surface p-4 transition-colors duration-200 ease-out hover:border-ink/40"
                >
                  {sample ? (
                    // Engine sample for this family (D-13).
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={sample.imageSrc}
                      alt={`Sample work for ${division.name}`}
                      className="h-40 w-full object-contain"
                    />
                  ) : (
                    <SetupPreview
                      widthMm={size.defaultW}
                      heightMm={size.defaultH}
                      shape={division.product.config.shapes[0] ?? "rect"}
                      config={division.product.config}
                    />
                  )}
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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl text-ink">Sample work</h2>
            <p className="mt-2 text-sm text-muted">
              Engine samples, labelled as such. These are not client photographs.
            </p>
          </div>
          <Link href="/gallery" className="text-sm text-ink underline">
            Open the gallery
          </Link>
        </div>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.slice(0, 6).map((item) => (
            <li key={item.id}>
              <GalleryCard item={item} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
