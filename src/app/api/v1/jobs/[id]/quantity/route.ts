import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { changeReorderQuantity } from "@/server/dashboard/reorder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const bodySchema = z.object({
  quantity: z.number().int().positive(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUserApi();
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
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
      return jsonError(422, "INVALID_QUANTITY", "Quantity must be a whole number.");
    }
    await changeReorderQuantity({
      accountId,
      userId: user.id,
      jobId: parsedId.data,
      quantity: parsed.data.quantity,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
