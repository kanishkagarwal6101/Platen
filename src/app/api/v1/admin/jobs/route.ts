import { NextResponse } from "next/server";
import { parseQueueQuery } from "@/core/dashboard/queue-query";
import { requireAdminApi } from "@/server/auth/session";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { loadAdminQueue } from "@/server/dashboard/admin-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const url = new URL(request.url);
    const query = parseQueueQuery({
      q: url.searchParams.get("q") ?? undefined,
      stage: url.searchParams.get("stage") ?? undefined,
      customer: url.searchParams.get("customer") ?? undefined,
      product: url.searchParams.get("product") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
    });
    const archive = url.searchParams.get("archive") === "1";
    const queue = await loadAdminQueue(query, { archive });
    return NextResponse.json(queue);
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
