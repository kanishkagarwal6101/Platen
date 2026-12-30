import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { createUserSupabase } from "@/server/supabase/user-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  bucket: z.enum(["artwork", "proofs", "invoices", "production", "public-media"]),
  path: z.string().min(1).max(500),
});

/** Signed URL lasts 5 minutes (SPEC §5.3). RLS decides whether the object is visible. */
export async function GET(request: Request) {
  try {
    const user = await requireUserApi();
    const url = new URL(request.url);
    const parsed = querySchema.safeParse({
      bucket: url.searchParams.get("bucket"),
      path: url.searchParams.get("path"),
    });
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    if (parsed.data.bucket === "production" && user.profile.role !== "admin") {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const supabase = await createUserSupabase();
    const { data, error } = await supabase.storage
      .from(parsed.data.bucket)
      .createSignedUrl(parsed.data.path, 300);

    if (error || !data?.signedUrl) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    return NextResponse.json({ url: data.signedUrl, expiresInSec: 300 });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
