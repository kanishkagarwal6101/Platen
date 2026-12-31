import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { parseProductConfig } from "@/core/catalogue/product-config";
import { readStoredJobConfig } from "@/core/dashboard/reorder-compat";
import { staffCanReplaceArtwork } from "@/core/pipeline/artwork-edit";
import { isJobStage } from "@/core/pipeline/stages";
import { MAX_UPLOAD_BYTES } from "@/core/preflight/magic";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { recordUpload, switchToUploadedArtwork } from "@/server/uploads/attach-artwork";
import {
  blockingIssue,
  inspectUpload,
  UploadInspectError,
} from "@/server/uploads/inspect-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const bodySchema = z.discriminatedUnion("step", [
  z.object({ step: z.literal("start"), bytes: z.number().int().positive().max(MAX_UPLOAD_BYTES) }),
  z.object({ step: z.literal("attach"), path: z.string().min(1).max(200) }),
]);

/** Staff "replace artwork" tool (SPEC §10). Files go straight to storage: Vercel caps bodies at 4.5 MB. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    const jobId = idSchema.safeParse((await context.params).id);
    if (!jobId.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(422, "INVALID_UPLOAD", "Check the file. Uploads are capped at 25 MB.");
    }

    const supabase = createServiceSupabase();
    const { data: job } = await supabase
      .from("jobs")
      .select("id, order_id, product_id, config, stage, archived_at")
      .eq("id", jobId.data)
      .maybeSingle();
    if (!job || job.archived_at || !isJobStage(job.stage)) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    if (!staffCanReplaceArtwork(job.stage)) {
      return jsonError(409, "JOB_LOCKED", "Artwork can be replaced only before production.");
    }
    const [{ data: order }, { data: product }] = await Promise.all([
      supabase.from("orders").select("account_id").eq("id", job.order_id).maybeSingle(),
      supabase.from("products").select("config").eq("id", job.product_id).maybeSingle(),
    ]);
    if (!order || !product) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    if (parsed.data.step === "start") {
      // Kept in the customer's folder so they can still open their own artwork.
      const path = `${order.account_id}/${randomUUID()}`;
      const signed = await supabase.storage.from("artwork").createSignedUploadUrl(path);
      if (signed.error || !signed.data) {
        return jsonError(500, "UPLOAD_FAILED", "Could not start the upload.");
      }
      return NextResponse.json({ signedUrl: signed.data.signedUrl, path });
    }

    if (!parsed.data.path.startsWith(`${order.account_id}/`)) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const file = await supabase.storage.from("artwork").download(parsed.data.path);
    if (file.error || !file.data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const print = parseProductConfig(product.config).print;
    const size = readStoredJobConfig(job.config, 1);
    const inspected = await inspectUpload({
      bytes: new Uint8Array(await file.data.arrayBuffer()),
      trimWMm: size.widthMm,
      trimHMm: size.heightMm,
      bleedMm: print.bleedMm,
      targetDpi: print.dpi,
      asLogo: false,
    });
    if (inspected.manualProof) {
      return jsonError(422, "UNSUPPORTED_TYPE", "Export this file as a PDF first.");
    }
    const blocked = blockingIssue(inspected);
    if (blocked) {
      return jsonError(422, blocked.code, blocked.message);
    }
    const assetId = await recordUpload({
      accountId: order.account_id,
      jobId: job.id,
      kind: "artwork",
      path: parsed.data.path,
      inspected,
    });
    await switchToUploadedArtwork({
      jobId: job.id,
      actorId: admin.id,
      needsStaffCheck: true,
      note: "Staff replaced the artwork.",
    });
    return NextResponse.json({ assetId, issues: inspected.issues }, { status: 201 });
  } catch (error) {
    if (error instanceof UploadInspectError) {
      return jsonError(error.status, error.code, error.message);
    }
    return handlePipelineRouteError(error);
  }
}
