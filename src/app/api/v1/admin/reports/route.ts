import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { loadAdminReport } from "@/server/dashboard/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const url = new URL(request.url);
    const parsed = querySchema.safeParse({
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
    });
    if (!parsed.success) {
      return jsonError(422, "INVALID_RANGE", "Give from and to dates.");
    }
    const report = await loadAdminReport(parsed.data.from, parsed.data.to);
    return NextResponse.json({ report });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
