import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_UPLOAD_BYTES } from "@/core/preflight/magic";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { consumeRateLimit } from "@/server/http/rate-limit";
import { accountIdForUser } from "@/server/jobs/account";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "@/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  kind: z.enum(["logo", "artwork"]),
  bytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  jobId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUserApi();
    if (!getSupabasePublicConfig() || !getSupabaseSecretKey()) {
      return jsonError(
        503,
        "SUPABASE_NOT_CONFIGURED",
        "Uploads need Supabase Storage. Files were not stored.",
      );
    }
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!consumeRateLimit(`upload:${user.id}:${ip}`, 20, 60_000)) {
      return jsonError(429, "RATE_LIMITED", "Too many uploads. Wait a minute.");
    }
    const accountId = await accountIdForUser(user.id);
    if (!accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Send a JSON body.");
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_UPLOAD", "Check the upload size and type.");
    }

    const objectId = randomUUID();
    const path = `${accountId}/${objectId}`;
    const supabase = createServiceSupabase();
    const signed = await supabase.storage
      .from("artwork")
      .createSignedUploadUrl(path);
    if (signed.error || !signed.data) {
      return jsonError(500, "UPLOAD_FAILED", "Could not start the upload.");
    }
    return NextResponse.json({
      bucket: "artwork",
      path,
      token: signed.data.token,
      signedUrl: signed.data.signedUrl,
      stored: true,
    });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
