import { GalleryCard } from "@/components/gallery/gallery-card";
import { EmptyState } from "@/components/ui/empty-state";
import { groupGalleryByFamily } from "@/core/gallery/gallery-item";
import { loadGallery } from "@/server/gallery/load-gallery";

export default async function GalleryPage() {
  const items = await loadGallery();
  const families = groupGalleryByFamily(items);

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-8"
    >
      <header>
        <p className="text-sm uppercase tracking-[0.16em] text-muted">Gallery</p>
        <h1 className="mt-2 text-3xl text-ink">Sample work by family</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Every piece here was drawn with this platform&apos;s print engine and
          labelled Sample work. These are not client photographs.
        </p>
      </header>

      {families.length === 0 ? (
        <EmptyState
          title="No gallery items yet"
          body="Configure a product to make the first piece."
        />
      ) : (
        families.map((family) => (
          <section key={family.divisionId} aria-labelledby={`family-${family.divisionSlug}`}>
            <h2 id={`family-${family.divisionSlug}`} className="text-xl text-ink">
              {family.divisionName}
            </h2>
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {family.items.map((item) => (
                <li key={item.id}>
                  <GalleryCard item={item} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </main>
  );
}
