import Link from "next/link";
import { ProductArt, productGlow } from "@/components/gallery/product-art";
import {
  makeLikeThisHref,
  sampleWorkCaption,
  type GalleryItemView,
} from "@/core/gallery/gallery-item";

export function GalleryCard({ item }: { item: GalleryItemView }) {
  const caption = sampleWorkCaption(item.isSample);
  // Stored titles can repeat the caption that the badge already shows.
  const title = item.title.replace(/^Sample work:\s*/i, "");
  return (
    <article className="glass lift flex h-full flex-col overflow-hidden p-2">
      <div
        className="relative flex h-64 items-center justify-center pt-7 overflow-hidden rounded-[18px]"
        style={{ background: productGlow(item.specs.productSlug) }}
      >
        <ProductArt
          slug={item.specs.productSlug}
          src={item.imageSrc}
          alt={`${caption}: ${title}`}
        />
        <span className="badge absolute left-3 top-3 bg-black/55 text-ink">{caption}</span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-xl text-ink first-letter:uppercase">{title}</h3>
        <p className="mt-1 text-sm text-muted">
          {item.specs.sizeMm} mm · {item.specs.material}
        </p>
        <div className="mt-auto pt-5">
          <Link href={makeLikeThisHref(item.specs)} className="btn btn-glass">
            Make one like this
          </Link>
        </div>
      </div>
    </article>
  );
}
