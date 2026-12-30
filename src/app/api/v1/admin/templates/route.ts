import { NextResponse } from "next/server";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import {
  createAdminTemplate,
  listAdminTemplates,
  templateWriteSchema,
} from "@/server/dashboard/admin-catalogue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi();
    const templates = await listAdminTemplates();
    return NextResponse.json({ templates });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminApi();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Send a JSON body.");
    }
    const parsed = templateWriteSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_TEMPLATE", "Check the template name and design.");
    }
    const created = await createAdminTemplate(parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
