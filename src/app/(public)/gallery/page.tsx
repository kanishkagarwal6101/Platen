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
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-14 px-4 pb-24 pt-12"
    >
      <header>
        <h1 className="text-5xl text-ink">Sample work</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">
          Each piece was made with this shop’s print engine. These are samples,
          not client photographs.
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
            <h2 id={`family-${family.divisionSlug}`} className="text-3xl text-ink">
              {family.divisionName}
            </h2>
            <ul className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
