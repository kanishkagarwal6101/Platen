import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { createUserSupabase } from "@/server/supabase/user-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireUserApi();
    const supabase = await createUserSupabase();
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, status, currency, gross_minor, paid_at, created_at",
      )
      .order("created_at", { ascending: false });
    throwIfDbUnavailable(error);
    if (error) {
      return NextResponse.json(
        { error: { code: "QUERY_FAILED", message: "Could not load orders.", details: [] } },
        { status: 500 },
      );
    }
    const orders = [];
    for (const order of data ?? []) {
      const jobs = await supabase
        .from("jobs")
        .select("id, job_no, stage, files_status, quantity, gross_minor, artwork_source")
        .eq("order_id", order.id)
        .is("archived_at", null)
        .order("job_no");
      orders.push({
        ...order,
        jobs: (jobs.data ?? []).map((job) => ({
          id: job.id,
          jobNo: job.job_no,
          stage: job.stage,
          filesStatus: job.files_status,
          quantity: job.quantity,
          grossMinor: job.gross_minor,
          artworkSource: job.artwork_source,
        })),
      });
    }
    return NextResponse.json({ orders });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
