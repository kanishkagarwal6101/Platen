import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError } from "@/server/http/auth-response";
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
    if (error) {
      return NextResponse.json(
        { error: { code: "QUERY_FAILED", message: "Could not load orders.", details: [] } },
        { status: 500 },
      );
    }
    return NextResponse.json({ orders: data ?? [] });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
