import { NextResponse } from "next/server";
import { requireAdminApi } from "@/server/auth/session";
import { handleAuthRouteError } from "@/server/http/auth-response";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi();
    const supabase = createServiceSupabase();
    const { data, error } = await supabase
      .from("jobs")
      .select("id, order_id, job_no, stage, files_status, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json(
        { error: { code: "QUERY_FAILED", message: "Could not load jobs.", details: [] } },
        { status: 500 },
      );
    }

    return NextResponse.json({ jobs: data ?? [] });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
