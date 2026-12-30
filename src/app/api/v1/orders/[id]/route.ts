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

    return NextResponse.json({ order: data });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
