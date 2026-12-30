import Link from "next/link";
import {
  makeLikeThisHref,
  sampleWorkCaption,
  type GalleryItemView,
} from "@/core/gallery/gallery-item";

export function GalleryCard({ item }: { item: GalleryItemView }) {
  const href = makeLikeThisHref(item.specs);
  return (
    <article className="flex h-full flex-col border border-ink/15 bg-surface">
      <div className="border-b border-ink/15 bg-base p-3">
        {/* Engine PNG, labelled as sample work (D-13). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.imageSrc}
          alt={`${sampleWorkCaption(item.isSample)}: ${item.title}`}
          className="mx-auto h-auto max-h-56 w-full object-contain"
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs uppercase tracking-[0.14em] text-muted">
          {sampleWorkCaption(item.isSample)}
        </p>
        <h3 className="mt-2 text-lg text-ink">{item.title}</h3>
        <p className="mt-1 text-sm text-muted">
          {item.specs.sizeMm} mm · {item.specs.material}
        </p>
        <Link
          href={href}
          className="mt-4 inline-flex h-11 items-center text-sm text-ink underline transition-colors duration-200 ease-out hover:text-accent"
        >
          Make one like this
        </Link>
      </div>
    </article>
  );
}
