import { NextResponse } from "next/server";
import { apiError } from "@/server/http/errors";
import { isCronRequestAllowed } from "@/server/http/internal-auth";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "@/server/env";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Daily keep-alive. Runs a small database query when Supabase is configured. */
export async function GET(request: Request) {
  if (!isCronRequestAllowed(request)) {
    return NextResponse.json(
      apiError("UNAUTHORIZED", "CRON_SECRET is required."),
      { status: 401 },
    );
  }

  if (!getSupabasePublicConfig() || !getSupabaseSecretKey()) {
    return NextResponse.json({ ok: true, phase: 1, database: "skipped" });
  }

  const supabase = createServiceSupabase();
  const { error } = await supabase.from("settings").select("key").limit(1);
  if (error) {
    return NextResponse.json(
      apiError("KEEPALIVE_FAILED", "Database keep-alive query failed."),
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, phase: 1, database: "ok" });
}
