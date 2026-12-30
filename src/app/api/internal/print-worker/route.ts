import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/server/http/errors";
import { isInternalRequestAllowed } from "@/server/http/internal-auth";
import { processPrintRun } from "@/server/print/process-print-run";
import { PipelineError } from "@/server/pipeline/errors";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "@/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const bodySchema = z.object({
  printRunId: z.string().uuid(),
});

export async function POST(request: Request) {
  if (!isInternalRequestAllowed(request)) {
    return NextResponse.json(apiError("UNAUTHORIZED", "INTERNAL_SECRET is required."), {
      status: 401,
    });
  }
  if (!getSupabasePublicConfig() || !getSupabaseSecretKey()) {
    return NextResponse.json(
      apiError(
        "SUPABASE_NOT_CONFIGURED",
        "The print worker needs Supabase. No files were generated.",
      ),
      { status: 503 },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(apiError("INVALID_JSON", "Send a JSON body."), { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(apiError("INVALID_RUN", "Send a printRunId."), { status: 422 });
  }
  try {
    const result = await processPrintRun(parsed.data.printRunId);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof PipelineError) {
      return NextResponse.json(apiError(error.code, error.message, error.details), {
        status: error.status,
      });
    }
    const message = error instanceof Error ? error.message : "Print worker failed.";
    return NextResponse.json(apiError("WORKER_FAILED", message), { status: 500 });
  }
}
