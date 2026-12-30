import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { retryPrintRun } from "@/server/print/process-print-run";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { jobUnlockState } from "@/server/print/unlock-files";
import { throwIfSchemaMissing } from "@/server/csv/schema-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function POST(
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
    const supabase = createServiceSupabase();
    const runQuery = await supabase
      .from("print_runs")
      .select("id, job_id")
      .eq("id", parsed.data)
      .maybeSingle();
    throwIfSchemaMissing(runQuery.error);
    if (!runQuery.data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const unlock = await jobUnlockState(runQuery.data.job_id);
    if (!unlock.unlocked) {
      return jsonError(409, "FILES_LOCKED", unlock.reason);
    }
    await retryPrintRun(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
