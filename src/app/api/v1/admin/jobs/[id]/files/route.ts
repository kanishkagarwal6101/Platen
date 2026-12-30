import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { jobUnlockState } from "@/server/print/unlock-files";
import { createServiceSupabase } from "@/server/supabase/admin-client";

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
    const unlock = await jobUnlockState(parsed.data);
    if (!unlock.unlocked) {
      return NextResponse.json({
        filesStatus: "locked",
        reason: unlock.reason,
        files: [],
      });
    }

    const supabase = createServiceSupabase();
    const { data: job } = await supabase
      .from("jobs")
      .select("files_status")
      .eq("id", parsed.data)
      .maybeSingle();
    const { data: runs } = await supabase
      .from("print_runs")
      .select("id, status, rows_done, rows_total, error")
      .eq("job_id", parsed.data)
      .order("created_at", { ascending: false })
      .limit(1);
    const run = runs?.[0];
    if (!run) {
      return NextResponse.json({
        filesStatus: job?.files_status ?? "locked",
        reason: unlock.reason,
        files: [],
      });
    }
    if (run.status === "running" || run.status === "queued") {
      const { restartExpiredPrintRuns } = await import("@/server/print/process-print-run");
      await restartExpiredPrintRuns();
    }
    const { data: files } = await supabase
      .from("print_files")
      .select("id, kind, filename, bytes, path")
      .eq("print_run_id", run.id);

    const signed = await Promise.all(
      (files ?? []).map(async (file) => {
        const url = await supabase.storage
          .from("production")
          .createSignedUrl(file.path, 300);
        return {
          id: file.id,
          kind: file.kind,
          filename: file.filename,
          bytes: file.bytes,
          url: url.data?.signedUrl ?? null,
        };
      }),
    );

    return NextResponse.json({
      filesStatus: job?.files_status ?? "locked",
      reason: unlock.reason,
      rowsDone: run.rows_done,
      rowsTotal: run.rows_total,
      printRunId: run.id,
      error: run.error,
      zipPath: `/api/v1/admin/jobs/${parsed.data}/files/zip`,
      files: signed,
    });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
