import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { getSupabasePublicConfig } from "@/server/env";
import {
  inspectUpload,
  UploadInspectError,
} from "@/server/uploads/inspect-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Local-only preview when Storage is not configured. The response says
 * stored: false so the UI cannot pretend the file was saved.
 */
export async function POST(request: Request) {
  try {
    // Uploading needs an account once Storage exists (D-11). Without keys,
    // this route only previews and never claims the file was stored.
    if (getSupabasePublicConfig()) {
      await requireUserApi();
    }
    const form = await request.formData();
    const file = form.get("file");
    const productSlug = form.get("productSlug");
    const widthMm = Number(form.get("widthMm"));
    const heightMm = Number(form.get("heightMm"));
    const asLogo = form.get("asLogo") === "true";
    if (!(file instanceof File) || typeof productSlug !== "string") {
      return jsonError(422, "INVALID_UPLOAD", "Attach a file to preview.");
    }
    const found = await loadProductBySlug(productSlug);
    if (!found) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const inspected = await inspectUpload({
      bytes,
      trimWMm: widthMm,
      trimHMm: heightMm,
      bleedMm: found.division.product.config.print.bleedMm,
      targetDpi: found.division.product.config.print.dpi,
      asLogo,
    });
    return NextResponse.json({
      stored: false,
      kind: inspected.kind,
      widthPx: inspected.widthPx,
      heightPx: inspected.heightPx,
      needsStaffCheck: true,
      manualProof: inspected.manualProof,
      issues: inspected.issues,
      previewPngBase64: inspected.previewPng
        ? Buffer.from(inspected.previewPng).toString("base64")
        : null,
      message:
        "This preview is local only. The file was not stored because Supabase is not configured.",
    });
  } catch (error) {
    if (error instanceof UploadInspectError) {
      return jsonError(error.status, error.code, error.message);
    }
    return handleAuthRouteError(error);
  }
}
