import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { downloadArtwork } from "@/server/assets/stored-artwork";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { PrintImageError, rasteriseLogo } from "@/server/rendering/print-images";
import { createUserSupabase } from "@/server/supabase/user-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

/**
 * Browser-safe picture of an uploaded file. PDFs cannot be shown in an image tag
 * and customer SVGs are never served as they are (SPEC §14.2), so both become PNG.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserApi();
    const parsed = idSchema.safeParse((await context.params).id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    // Read through RLS: another customer's asset is simply not there.
    const supabase = await createUserSupabase();
    const { data: asset } = await supabase
      .from("assets")
      .select("id, kind, path, sha256")
      .eq("id", parsed.data)
      .in("kind", ["logo", "artwork"])
      .maybeSingle();
    if (!asset) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const image = await rasteriseLogo(await downloadArtwork(asset));
    return new NextResponse(Buffer.from(image.bytes), {
      headers: {
        "Content-Type": image.mime,
        "X-Content-Type-Options": "nosniff",
        // An asset row never changes its file, so the browser may keep it.
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    if (error instanceof PrintImageError) {
      return jsonError(422, error.code, error.message);
    }
    return handleAuthRouteError(error);
  }
}
