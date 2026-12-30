import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { createCsvAccountingExporter } from "@/server/accounting/exporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  from: z.string().min(8),
  to: z.string().min(8),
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
    const csv = await createCsvAccountingExporter().exportPaidOrders(
      parsed.data.from,
      parsed.data.to,
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="accounting.csv"',
      },
    });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
