import Link from "next/link";
import { InstantCalculator } from "@/components/configurator/instant-calculator";
import { SetupPreview } from "@/components/configurator/setup-preview";
import { GalleryCard } from "@/components/gallery/gallery-card";
import { ProductArt, productGlow } from "@/components/gallery/product-art";
import { formatMinor } from "@/core/money";
import { fromPriceGrossMinor } from "@/core/pricing/from-price";
import type { ProductView } from "@/lib/catalogue-view";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { loadGallery } from "@/server/gallery/load-gallery";

const STEPS = [
  {
    title: "Set the size",
    body: "Type any width and height in millimetres. The price updates as you go.",
  },
  {
    title: "Design it or upload it",
    body: "Start from a template in the browser, or send us your finished artwork.",
  },
  {
    title: "Approve, then we print",
    body: "You see exactly what will be printed. Nothing goes to press until you say yes.",
  },
];

export default async function HomePage() {
  const [catalogue, gallery] = await Promise.all([loadCatalogue(), loadGallery()]);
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
  const tiles = catalogue.divisions.map((division) => ({
    division,
    sample: gallery.find((item) => item.divisionId === division.id),
    fromMinor: fromPriceGrossMinor({
      config: division.product.config,
      materials: division.product.materials,
      options: division.product.options,
      tiers: division.product.tiers,
      vatRateBp: catalogue.settings.vatRateBp,
    }),
  }));
  const tileFor = (slug: string) =>
    tiles.find((tile) => tile.division.product.slug === slug);
  const race = tileFor("race-event-numbers");
  const label = tileFor("labels-stickers");
  const trophy = tileFor("trophies");

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-24 px-4 pb-24 pt-12 sm:pt-16"
    >
      <section className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <h1 className="text-5xl leading-[1.04] text-ink sm:text-6xl lg:text-7xl">
            Custom print, priced as you type
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted">
            Labels, race numbers, stamps, trophies and laser-cut pieces, made to
            the exact size you need.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#products" className="btn btn-primary min-h-12 px-6">
              Choose a product
            </Link>
            <Link href="/calculator" className="btn btn-glass min-h-12 px-6">
              Get a price
            </Link>
          </div>
        </div>

        <div className="relative mx-auto aspect-[1/0.92] w-full max-w-xl">
          {race?.sample ? (
            <div className="absolute right-[2%] top-[6%] w-[78%] rotate-[7deg]">
              <ProductArt
                slug="race-event-numbers"
                src={race.sample.imageSrc}
                alt="Sample race number 1042"
                className="w-full"
              />
            </div>
          ) : null}
          {trophy?.sample ? (
            <div className="absolute bottom-[4%] right-[2%] w-[48%] -rotate-[8deg]">
              <ProductArt
                slug="trophies"
                src={trophy.sample.imageSrc}
                alt="Sample engraved trophy plate"
                className="w-full"
              />
            </div>
          ) : null}
          {label?.sample ? (
            <div className="absolute left-[2%] top-0 w-[31%] -rotate-[12deg]">
              <ProductArt
                slug="labels-stickers"
                src={label.sample.imageSrc}
                alt="Sample round label"
                className="w-full"
              />
            </div>
          ) : null}
          {race && race.fromMinor !== undefined ? (
            <Link
              href={`/products/${race.division.product.slug}`}
              className="glass glass-dark lift absolute bottom-[12%] left-0 w-[58%] p-5 sm:p-6"
            >
              <p className="text-sm text-muted">{race.division.name}</p>
              <p className="mt-1 font-heading text-3xl text-ink sm:text-4xl">
                {formatMinor(race.fromMinor, catalogue.settings.currency)}
              </p>
              <p className="mt-1 text-sm text-muted">Starting price, VAT included</p>
            </Link>
          ) : null}
        </div>
      </section>

      <section id="products" className="scroll-mt-28">
        <h2 className="text-4xl text-ink">What are you making?</h2>
        <ul className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tiles.map(({ division, sample, fromMinor }) => {
            const size = division.product.config.size;
            return (
              <li key={division.id}>
                <Link
                  href={`/products/${division.product.slug}`}
                  className="lift relative flex h-[26rem] flex-col overflow-hidden rounded-[28px] border border-white/15"
                  style={{ background: productGlow(division.product.slug) }}
                >
                  <div className="flex h-[16.5rem] items-center justify-center">
                    {sample ? (
                      <ProductArt
                        slug={division.product.slug}
                        src={sample.imageSrc}
                        alt={`Sample work for ${division.name}`}
                      />
                    ) : (
                      <div className="w-3/4">
                        <SetupPreview
                          widthMm={size.defaultW}
                          heightMm={size.defaultH}
                          shape={division.product.config.shapes[0] ?? "rect"}
                          config={division.product.config}
                        />
                      </div>
                    )}
                  </div>
                  <div className="glass glass-dark absolute inset-x-3 bottom-3 p-4">
                    <h3 className="text-xl text-ink">{division.name}</h3>
                    <p className="mt-1 text-sm text-muted">{division.description}</p>
                    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                      <p className="text-base text-ink">
                        {fromMinor !== undefined
                          ? `from ${formatMinor(fromMinor, catalogue.settings.currency)}`
                          : "Priced to size"}
                      </p>
                      <p className="text-muted">
                        {size.minW}–{size.maxW} × {size.minH}–{size.maxH} mm
                      </p>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <InstantCalculator products={products} shop={catalogue.settings} />

      <section>
        <h2 className="text-4xl text-ink">How ordering works</h2>
        <ol className="glass mt-8 grid md:grid-cols-3">
          {STEPS.map((step) => (
            <li
              key={step.title}
              className="border-white/10 p-6 not-first:border-t sm:p-8 md:not-first:border-l md:not-first:border-t-0"
            >
              <h3 className="text-2xl text-ink">{step.title}</h3>
              <p className="mt-2 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-4xl text-ink">Start from a sample</h2>
            <p className="mt-3 max-w-xl text-muted">
              Made with our own print engine, not client photographs. Open one with
              its size and material already set.
            </p>
          </div>
          <Link href="/gallery" className="btn btn-glass">
            See the gallery
          </Link>
        </div>
        <ul className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.slice(0, 3).map((item) => (
            <li key={item.id}>
              <GalleryCard item={item} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
