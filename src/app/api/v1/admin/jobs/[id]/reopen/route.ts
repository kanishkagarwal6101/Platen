import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { reopenProof } from "@/server/proofs/reopen-proof";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const bodySchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export async function POST(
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
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "REASON_REQUIRED", "Say why the proof is being reopened.");
    }
    await reopenProof({
      jobId: parsedId.data,
      adminId: admin.id,
      reason: parsed.data.reason,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
