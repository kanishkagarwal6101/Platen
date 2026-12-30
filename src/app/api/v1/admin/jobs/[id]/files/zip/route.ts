import { NextResponse } from "next/server";
import { z } from "zod";
import { canDownloadProductionFiles } from "@/core/pipeline/download-gate";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { jobUnlockState } from "@/server/print/unlock-files";
import { zipStore } from "@/server/print/zip-store";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { throwIfSchemaMissing } from "@/server/csv/schema-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function GET(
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

    const unlock = await jobUnlockState(parsed.data);
    const supabase = createServiceSupabase();
    const jobQuery = await supabase
      .from("jobs")
      .select("files_status, job_no")
      .eq("id", parsed.data)
      .maybeSingle();
    throwIfSchemaMissing(jobQuery.error);
    if (!jobQuery.data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    if (
      !canDownloadProductionFiles({
        isAdmin: admin.profile.role === "admin",
        filesUnlocked: unlock.unlocked,
        filesReady: jobQuery.data.files_status === "ready",
      })
    ) {
      return jsonError(
        409,
        "FILES_LOCKED",
        unlock.unlocked ? "Print files are not ready yet." : unlock.reason,
      );
    }

    const runs = await supabase
      .from("print_runs")
      .select("id")
      .eq("job_id", parsed.data)
      .eq("status", "ready")
      .order("created_at", { ascending: false })
      .limit(1);
    const run = runs.data?.[0];
    if (!run) {
      return jsonError(409, "FILES_LOCKED", "Print files are not ready yet.");
    }
    const files = await supabase
      .from("print_files")
      .select("filename, path")
      .eq("print_run_id", run.id);
    const entries = [];
    for (const file of files.data ?? []) {
      const downloaded = await supabase.storage.from("production").download(file.path);
      if (downloaded.error || !downloaded.data) {
        return jsonError(500, "ZIP_FAILED", "Could not read a production file.");
      }
      entries.push({
        name: file.filename,
        bytes: new Uint8Array(await downloaded.data.arrayBuffer()),
      });
    }
    const zip = zipStore(entries);
    return new NextResponse(Buffer.from(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="J${jobQuery.data.job_no}-production.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
