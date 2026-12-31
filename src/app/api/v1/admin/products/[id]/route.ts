import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import {
  loadAdminProduct,
  materialPatchSchema,
  optionPatchSchema,
  productPatchSchema,
  tierPatchSchema,
  updateAdminMaterial,
  updateAdminOption,
  updateAdminProduct,
  updateAdminTier,
} from "@/server/dashboard/admin-catalogue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const bodySchema = z.object({
  product: productPatchSchema.optional(),
  material: materialPatchSchema.optional(),
  option: optionPatchSchema.optional(),
  tier: tierPatchSchema.optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi();
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const detail = await loadAdminProduct(parsed.data);
    if (!detail) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    return NextResponse.json(detail);
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi();
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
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
      return jsonError(422, "INVALID_PRODUCT", "Check the product fields.");
    }
    if (parsed.data.product) {
      await updateAdminProduct(parsedId.data, parsed.data.product);
    }
    if (parsed.data.material) {
      await updateAdminMaterial(parsedId.data, parsed.data.material);
    }
    if (parsed.data.option) {
      await updateAdminOption(parsedId.data, parsed.data.option);
    }
    if (parsed.data.tier) {
      await updateAdminTier(parsedId.data, parsed.data.tier);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
