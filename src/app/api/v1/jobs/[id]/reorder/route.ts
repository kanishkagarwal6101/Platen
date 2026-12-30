import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { reorderFromJob } from "@/server/dashboard/reorder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const bodySchema = z.object({
  quantity: z.number().int().positive().optional(),
});

export async function POST(
  request: Request,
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
    let body: unknown = {};
    const text = await request.text();
    if (text.length > 0) {
      try {
        body = JSON.parse(text) as unknown;
      } catch {
        return jsonError(400, "INVALID_JSON", "Send a JSON body.");
      }
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_QUANTITY", "Quantity must be a whole number.");
    }
    const result = await reorderFromJob({
      userId: user.id,
      accountId,
      jobId: parsedId.data,
      quantity: parsed.data.quantity,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
