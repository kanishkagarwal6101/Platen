import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { createUserSupabase } from "@/server/supabase/user-client";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserApi();
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const supabase = await createUserSupabase();
    const { data, error } = await supabase
      .from("proofs")
      .select("id, job_id, version, snapshot, snapshot_hash, preview_paths, status, note, created_at")
      .eq("id", parsed.data)
      .maybeSingle();

    if (error || !data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const previewPaths =
      data.preview_paths && typeof data.preview_paths === "object"
        ? (data.preview_paths as Record<string, unknown>)
        : {};
    const pngPath = typeof previewPaths.png === "string" ? previewPaths.png : null;
    let previewUrl: string | null = null;
    if (pngPath) {
      const service = createServiceSupabase();
      const signed = await service.storage.from("proofs").createSignedUrl(pngPath, 300);
      previewUrl = signed.data?.signedUrl ?? null;
    }

    const snapshot =
      data.snapshot && typeof data.snapshot === "object"
        ? (data.snapshot as Record<string, unknown>)
        : {};

    return NextResponse.json({
      proof: {
        id: data.id,
        jobId: data.job_id,
        version: data.version,
        snapshotHash: data.snapshot_hash,
        status: data.status,
        note: data.note,
        createdAt: data.created_at,
        previewUrl,
        artworkSource: snapshot.artworkSource ?? null,
        design: snapshot.design ?? null,
        print: snapshot.print ?? null,
      },
    });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
