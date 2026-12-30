import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { createUserSupabase } from "@/server/supabase/user-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserApi();
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const supabase = await createUserSupabase();
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, status, currency, net_minor, vat_minor, delivery_minor, gross_minor, paid_at, created_at",
      )
      .eq("id", parsed.data)
      .maybeSingle();

    if (error || !data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const { data: jobs } = await supabase
      .from("jobs")
      .select("id, job_no, stage, files_status, quantity, gross_minor, artwork_source")
      .eq("order_id", data.id)
      .is("archived_at", null)
      .order("job_no");

    return NextResponse.json({
      order: data,
      jobs: (jobs ?? []).map((job) => ({
        id: job.id,
        jobNo: job.job_no,
        stage: job.stage,
        filesStatus: job.files_status,
        quantity: job.quantity,
        grossMinor: job.gross_minor,
        artworkSource: job.artwork_source,
      })),
    });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
