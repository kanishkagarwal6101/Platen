import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import {
  blockingIssue,
  inspectUpload,
  UploadInspectError,
} from "@/server/uploads/inspect-upload";
import {
  recordUpload,
  requireEditableJob,
  switchToUploadedArtwork,
} from "@/server/uploads/attach-artwork";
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

    if (parsed.data.jobId) {
      await requireEditableJob({ jobId: parsed.data.jobId, accountId });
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

    const blocked = blockingIssue(inspected);
    if (blocked && !inspected.manualProof) {
      return NextResponse.json(
        {
          error: {
            code: blocked.code,
            message: blocked.message,
            details: inspected.issues,
          },
        },
        { status: 422 },
      );
    }

    const assetId = await recordUpload({
      accountId,
      jobId: parsed.data.jobId ?? null,
      kind: parsed.data.asLogo ? "logo" : "artwork",
      path: parsed.data.path,
      inspected,
    });

    if (parsed.data.jobId && !parsed.data.asLogo) {
      // No proof yet: staff check the file and then issue one (D-2).
      await switchToUploadedArtwork({
        jobId: parsed.data.jobId,
        actorId: user.id,
        needsStaffCheck: true,
        note: "Customer uploaded artwork.",
      });
    }

    return NextResponse.json({
      assetId,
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
    return handlePipelineRouteError(error);
  }
}
