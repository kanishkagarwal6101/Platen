import "server-only";

import { cache } from "react";
import { z } from "zod";
import {
  galleryImageSrc,
  parseGallerySpecs,
  type GalleryItemView,
} from "@/core/gallery/gallery-item";
import { LOCAL_GALLERY_ITEMS } from "@/core/gallery/local-items";
import { isMissingSchemaError } from "@/server/catalogue/schema-missing";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { getSupabasePublicConfig } from "@/server/env";
import { createPublicSupabase } from "@/server/supabase/public-client";

const galleryRowSchema = z.object({
  id: z.string().uuid(),
  division_id: z.string().uuid(),
  title: z.string(),
  image_path: z.string(),
  specs: z.unknown(),
  is_sample: z.boolean(),
  sort_order: z.number().int(),
});

const GALLERY_TTL_MS = 30_000;
let galleryMemory: { expiresAt: number; items: GalleryItemView[] } | null = null;

export const loadGallery = cache(async function loadGallery(): Promise<GalleryItemView[]> {
  if (galleryMemory && galleryMemory.expiresAt > Date.now()) {
    return galleryMemory.items;
  }
  const items = await readGallery();
  galleryMemory = { expiresAt: Date.now() + GALLERY_TTL_MS, items };
  return items;
});

async function readGallery(): Promise<GalleryItemView[]> {
  const catalogue = await loadCatalogue();
  if (!getSupabasePublicConfig() || catalogue.source === "local-seed") {
    return [...LOCAL_GALLERY_ITEMS];
  }

  const supabase = createPublicSupabase();
  const result = await supabase
    .from("gallery_items")
    .select("id, division_id, title, image_path, specs, is_sample, sort_order")
    .order("sort_order");

  if (isMissingSchemaError(result.error)) {
    return [...LOCAL_GALLERY_ITEMS];
  }
  if (result.error) {
    throw new Error("Could not load the gallery from the database.");
  }

  const rows = z.array(galleryRowSchema).parse(result.data ?? []);
  if (rows.length === 0) {
    return [...LOCAL_GALLERY_ITEMS];
  }

  const items: GalleryItemView[] = [];
  for (const row of rows) {
    const division = catalogue.divisions.find((entry) => entry.id === row.division_id);
    const specs = parseGallerySpecs(row.specs);
    if (!division || !specs) {
      continue;
    }
    items.push({
      id: row.id,
      divisionId: division.id,
      divisionSlug: division.slug,
      divisionName: division.name,
      title: row.title,
      imageSrc: galleryImageSrc(row.image_path),
      specs,
      isSample: row.is_sample,
      sortOrder: row.sort_order,
    });
  }

  return items.length > 0 ? items : [...LOCAL_GALLERY_ITEMS];
}
