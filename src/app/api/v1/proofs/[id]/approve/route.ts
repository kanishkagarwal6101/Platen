import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { approveProof } from "@/server/proofs/decide-proof";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const bodySchema = z.object({
  confirmed: z.boolean(),
  snapshotHash: z.string().min(16).max(128),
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
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Send a JSON body.");
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_DECISION", "Confirm the proof and send its hash.");
    }
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    await approveProof({
      proofId: parsedId.data,
      userId: user.id,
      accountId,
      confirmed: parsed.data.confirmed,
      snapshotHash: parsed.data.snapshotHash,
      ip,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
