import { z } from "zod";
import { jobConfigToQuery, type JobConfig } from "../catalogue/job-config";
import { shapeSchema, type Shape } from "../catalogue/product-config";

export const SAMPLE_WORK_LABEL = "Sample work";

export const gallerySpecsSchema = z.object({
  sizeMm: z.string().min(1),
  material: z.string().min(1),
  widthMm: z.number().int().positive(),
  heightMm: z.number().int().positive(),
  shape: shapeSchema,
  productSlug: z.string().min(1),
  materialId: z.string().uuid(),
  quantity: z.number().int().positive().default(1),
});

export type GallerySpecs = z.infer<typeof gallerySpecsSchema>;

export type GalleryItemView = {
  id: string;
  divisionId: string;
  divisionSlug: string;
  divisionName: string;
  title: string;
  imageSrc: string;
  specs: GallerySpecs;
  isSample: boolean;
  sortOrder: number;
};

export type GalleryFamily = {
  divisionId: string;
  divisionSlug: string;
  divisionName: string;
  items: GalleryItemView[];
};

/** Map a stored public-media path onto the app's static sample files. */
export function galleryImageSrc(imagePath: string): string {
  const trimmed = imagePath.replace(/^\/+/, "");
  if (trimmed.startsWith("gallery/")) {
    return `/${trimmed}`;
  }
  return `/gallery/${trimmed}`;
}

export function parseGallerySpecs(value: unknown): GallerySpecs | undefined {
  const parsed = gallerySpecsSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function makeLikeThisHref(specs: GallerySpecs): string {
  const job: JobConfig = {
    widthMm: specs.widthMm,
    heightMm: specs.heightMm,
    quantity: specs.quantity,
    materialId: specs.materialId,
    optionIds: [],
    shape: specs.shape,
    orientation: "as-specified",
  };
  return `/products/${specs.productSlug}?${jobConfigToQuery(job)}`;
}

export function groupGalleryByFamily(
  items: readonly GalleryItemView[],
): GalleryFamily[] {
  const families: GalleryFamily[] = [];
  const index = new Map<string, GalleryFamily>();
  const ordered = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const item of ordered) {
    const existing = index.get(item.divisionId);
    if (existing) {
      existing.items.push(item);
      continue;
    }
    const family: GalleryFamily = {
      divisionId: item.divisionId,
      divisionSlug: item.divisionSlug,
      divisionName: item.divisionName,
      items: [item],
    };
    index.set(item.divisionId, family);
    families.push(family);
  }
  return families;
}

export function sampleWorkCaption(isSample: boolean): string {
  return isSample ? SAMPLE_WORK_LABEL : "Gallery";
}

export type { Shape };
