import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { loadUserDetail, updateUserAsAdmin, userPatchSchema } from "@/server/dashboard/admin-users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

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
    const detail = await loadUserDetail(parsed.data);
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
    const admin = await requireAdminApi();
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
    const parsed = userPatchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_USER", "Send a role or status.");
    }
    await updateUserAsAdmin({
      actorId: admin.id,
      targetId: parsedId.data,
      role: parsed.data.role,
      status: parsed.data.status,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
