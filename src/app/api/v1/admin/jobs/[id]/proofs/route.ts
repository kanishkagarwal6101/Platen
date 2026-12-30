import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { createProofVersion } from "@/server/proofs/create-proof";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const supabase = createServiceSupabase();
    await supabase
      .from("jobs")
      .update({ needs_staff_check: false })
      .eq("id", parsed.data);
    const created = await createProofVersion({
      jobId: parsed.data,
      actorId: admin.id,
      actorRole: "admin",
      accountId: null,
      note: "Staff checked the upload and issued a proof.",
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
