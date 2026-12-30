import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { createUserSupabase } from "@/server/supabase/user-client";
import { createServiceSupabase } from "@/server/supabase/admin-client";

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
    const { data: order } = await supabase
      .from("orders")
      .select("id")
      .eq("id", parsed.data)
      .maybeSingle();
    if (!order) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const { data: invoice, error } = await supabase
      .from("invoices")
      .select("id, invoice_number, issued_at, pdf_path")
      .eq("order_id", parsed.data)
      .maybeSingle();

    if (error || !invoice) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    let url: string | null = null;
    if (invoice.pdf_path) {
      const service = createServiceSupabase();
      const signed = await service.storage
        .from("invoices")
        .createSignedUrl(invoice.pdf_path, 300);
      url = signed.data?.signedUrl ?? null;
    }

    return NextResponse.json({
      invoice: {
        id: invoice.id,
        invoiceNumber: invoice.invoice_number,
        issuedAt: invoice.issued_at,
        url,
        testMode: true,
      },
    });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
