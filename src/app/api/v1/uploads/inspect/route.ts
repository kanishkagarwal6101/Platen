import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { accountIdForUser } from "@/server/jobs/account";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import {
  inspectUpload,
  UploadInspectError,
} from "@/server/uploads/inspect-upload";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  path: z.string().min(1).max(200),
  productSlug: z.string().min(1).max(80),
  widthMm: z.number().int().positive(),
  heightMm: z.number().int().positive(),
  asLogo: z.boolean().optional(),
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
      return jsonError(422, "INVALID_UPLOAD", "Check the upload.");
    }
    if (!parsed.data.path.startsWith(`${accountId}/`)) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const found = await loadProductBySlug(parsed.data.productSlug);
    if (!found) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const userClient = await createUserSupabase();
    const downloaded = await userClient.storage
      .from("artwork")
      .download(parsed.data.path);
    if (downloaded.error || !downloaded.data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
    const inspected = await inspectUpload({
      bytes,
      trimWMm: parsed.data.widthMm,
      trimHMm: parsed.data.heightMm,
      bleedMm: found.division.product.config.print.bleedMm,
      targetDpi: found.division.product.config.print.dpi,
      asLogo: parsed.data.asLogo === true,
    });

    const blocking = inspected.issues.filter(
      (issue) =>
        issue.code === "ASPECT_RATIO" || issue.code === "IMAGE_DPI_LOW",
    );
    if (blocking.length > 0 && !inspected.manualProof) {
      return NextResponse.json(
        {
          error: {
            code: blocking[0]?.code ?? "PREFLIGHT",
            message: blocking[0]?.message ?? "The upload failed preflight.",
            details: inspected.issues,
          },
        },
        { status: 422 },
      );
    }

    const supabase = createServiceSupabase();
    const { data: asset, error } = await supabase
      .from("assets")
      .insert({
        account_id: accountId,
        job_id: parsed.data.jobId ?? null,
        kind: parsed.data.asLogo ? "logo" : "artwork",
        path: parsed.data.path,
        mime: inspected.mime,
        bytes: inspected.bytes,
        width_px: inspected.widthPx,
        height_px: inspected.heightPx,
        sha256: inspected.sha256,
      })
      .select("id")
      .single();
    if (error || !asset) {
      return jsonError(500, "SAVE_FAILED", "Could not record the upload.");
    }

    if (parsed.data.jobId && !parsed.data.asLogo) {
      await supabase
        .from("jobs")
        .update({
          artwork_source: "upload",
          needs_staff_check: true,
        })
        .eq("id", parsed.data.jobId);
      try {
        const { createProofVersion } = await import("@/server/proofs/create-proof");
        await createProofVersion({
          jobId: parsed.data.jobId,
          actorId: user.id,
          actorRole: "customer",
          accountId,
        });
      } catch {
        // Upload stays stored even if proof rendering fails; staff can re-issue.
      }
    }

    return NextResponse.json({
      assetId: asset.id,
      stored: true,
      kind: inspected.kind,
      widthPx: inspected.widthPx,
      heightPx: inspected.heightPx,
      needsStaffCheck: true,
      manualProof: inspected.manualProof,
      issues: inspected.issues,
      previewPngBase64: inspected.previewPng
        ? Buffer.from(inspected.previewPng).toString("base64")
        : null,
    });
  } catch (error) {
    if (error instanceof UploadInspectError) {
      return jsonError(error.status, error.code, error.message);
    }
    return handleAuthRouteError(error);
  }
}
