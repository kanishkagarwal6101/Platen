import "server-only";

import type { Design } from "@/core/layout/design";
import type { ImageAssetMeta } from "@/core/preflight/score-design";
import { getOptionalUser } from "@/server/auth/session";
import {
  designAssetIds,
  loadDesignAssetMeta,
  loadDesignImages,
} from "@/server/assets/stored-artwork";
import { accountIdForUser } from "@/server/jobs/account";
import type { PrintImages } from "@/server/rendering/print-images";
import { createServiceSupabase } from "@/server/supabase/admin-client";

const PREVIEW_IMAGE_DPI = 192;

/** Drafts work without an account; only designs with logos need to know whose they are. */
async function sessionAccountId(design: Design): Promise<string | null> {
  if (designAssetIds(design).length === 0) {
    return null;
  }
  const user = await getOptionalUser();
  return user ? accountIdForUser(user.id) : null;
}

export async function loadSessionDesignImages(
  design: Design,
  colourMode: "cmyk" | "mono",
): Promise<PrintImages> {
  const accountId = await sessionAccountId(design);
  return accountId
    ? loadDesignImages({ accountId, design, dpi: PREVIEW_IMAGE_DPI, colourMode })
    : {};
}

export async function loadSessionAssetMeta(
  design: Design,
): Promise<Record<string, ImageAssetMeta>> {
  const accountId = await sessionAccountId(design);
  return accountId ? loadDesignAssetMeta(accountId, design) : {};
}

/**
 * For a proof the caller has already been allowed to read. Uses the owning
 * account, so staff opening a customer's proof see its logos too.
 */
export async function loadProofImages(
  jobId: string,
  design: Design,
  colourMode: "cmyk" | "mono",
): Promise<PrintImages> {
  if (designAssetIds(design).length === 0) {
    return {};
  }
  const supabase = createServiceSupabase();
  const { data: job } = await supabase
    .from("jobs")
    .select("order_id")
    .eq("id", jobId)
    .maybeSingle();
  const { data: order } = job
    ? await supabase
        .from("orders")
        .select("account_id")
        .eq("id", job.order_id)
        .maybeSingle()
    : { data: null };
  return order
    ? loadDesignImages({
        accountId: order.account_id,
        design,
        dpi: PREVIEW_IMAGE_DPI,
        colourMode,
      })
    : {};
}
