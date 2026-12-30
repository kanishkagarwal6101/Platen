import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { listAdminGallery, updateGalleryItem } from "@/server/dashboard/admin-catalogue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(120).optional(),
  sortOrder: z.number().int().optional(),
});

export async function GET() {
  try {
    await requireAdminApi();
    const items = await listAdminGallery();
    return NextResponse.json({ items });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAdminApi();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Send a JSON body.");
    }
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_GALLERY", "Check the gallery fields.");
    }
    await updateGalleryItem(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
