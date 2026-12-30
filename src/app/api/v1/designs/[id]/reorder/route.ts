import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { reorderFromDesign } from "@/server/dashboard/reorder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUserApi();
    if (user.profile.role === "admin") {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const accountId = await accountIdForUser(user.id);
    if (!accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const result = await reorderFromDesign({
      userId: user.id,
      accountId,
      designId: parsedId.data,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
