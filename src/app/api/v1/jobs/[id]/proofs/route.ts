import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { createProofVersion } from "@/server/proofs/create-proof";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUserApi();
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const accountId = await accountIdForUser(user.id);
    if (!accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const created = await createProofVersion({
      jobId: parsed.data,
      actorId: user.id,
      actorRole: user.profile.role === "admin" ? "admin" : "customer",
      accountId: user.profile.role === "admin" ? null : accountId,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
