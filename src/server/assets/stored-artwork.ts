import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import type { Design } from "@/core/layout/design";
import type { ImageAssetMeta } from "@/core/preflight/score-design";
import {
  preparePrintImage,
  PrintImageError,
  type PrintImage,
  type PrintImages,
} from "@/server/rendering/print-images";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export type StoredAsset = {
  id: string;
  path: string;
  mime: string;
  sha256: string | null;
  width_px: number | null;
  height_px: number | null;
};

const uuidSchema = z.string().uuid();
const ASSET_COLUMNS = "id, path, mime, sha256, width_px, height_px";

export function designAssetIds(design: Design): string[] {
  const ids = new Set<string>();
  for (const element of design.elements) {
    // Browser-only logos carry a "local-" id that Postgres would reject.
    if (element.type === "image" && uuidSchema.safeParse(element.assetId).success) {
      ids.add(element.assetId);
    }
  }
  return [...ids].sort();
}

/**
 * Looks assets up by account, not by job: reorders copy asset rows but the
 * design still names the originals, and an id from another account finds nothing.
 */
export async function findAssets(
  accountId: string,
  assetIds: readonly string[],
): Promise<StoredAsset[]> {
  if (assetIds.length === 0) {
    return [];
  }
  const { data, error } = await createServiceSupabase()
    .from("assets")
    .select(ASSET_COLUMNS)
    .eq("account_id", accountId)
    .in("id", [...assetIds])
    .order("id");
  if (error) {
    throw new Error("Could not read the stored artwork.");
  }
  return data ?? [];
}

export function assetMeta(
  assets: readonly StoredAsset[],
): Record<string, ImageAssetMeta> {
  const meta: Record<string, ImageAssetMeta> = {};
  for (const asset of assets) {
    if (asset.width_px && asset.height_px) {
      meta[asset.id] = { widthPx: asset.width_px, heightPx: asset.height_px };
    }
  }
  return meta;
}

export async function loadDesignAssetMeta(accountId: string, design: Design) {
  return assetMeta(await findAssets(accountId, designAssetIds(design)));
}

/** The bytes must still be the ones that were checked and approved. */
export async function downloadArtwork(
  asset: Pick<StoredAsset, "path" | "sha256">,
): Promise<Uint8Array> {
  const { data, error } = await createServiceSupabase()
    .storage.from("artwork")
    .download(asset.path);
  if (error || !data) {
    throw new PrintImageError("The stored artwork could not be opened.");
  }
  const bytes = new Uint8Array(await data.arrayBuffer());
  if (asset.sha256 && createHash("sha256").update(bytes).digest("hex") !== asset.sha256) {
    throw new PrintImageError("The stored artwork no longer matches the checked file.");
  }
  return bytes;
}

/** Image data for every logo in a design, sized for its largest placement. */
export async function loadDesignImages(args: {
  accountId: string;
  design: Design;
  dpi: number;
  colourMode: "cmyk" | "mono";
}): Promise<PrintImages> {
  const assets = await findAssets(args.accountId, designAssetIds(args.design));
  const images: Record<string, PrintImage> = {};
  for (const asset of assets) {
    let boxWMm = 0;
    let boxHMm = 0;
    for (const element of args.design.elements) {
      if (element.type === "image" && element.assetId === asset.id) {
        boxWMm = Math.max(boxWMm, element.w);
        boxHMm = Math.max(boxHMm, element.h);
      }
    }
    images[asset.id] = await preparePrintImage({
      bytes: await downloadArtwork(asset),
      boxWMm,
      boxHMm,
      dpi: args.dpi,
      colourMode: args.colourMode,
    });
  }
  return images;
}
