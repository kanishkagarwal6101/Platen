import "server-only";

import { createServiceSupabase } from "@/server/supabase/admin-client";
import { renderInvoicePdf } from "./invoice-pdf";

export async function issueInvoice(orderId: string): Promise<{
  invoiceNumber: string;
  pdfPath: string | null;
}> {
  const supabase = createServiceSupabase();
  const existing = await supabase
    .from("invoices")
    .select("invoice_number, pdf_path")
    .eq("order_id", orderId)
    .maybeSingle();
  if (existing.data) {
    return {
      invoiceNumber: existing.data.invoice_number,
      pdfPath: existing.data.pdf_path,
    };
  }

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, account_id, currency, net_minor, vat_minor, gross_minor, billing, placed_by",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (!order) {
    throw new Error("Order missing for invoice");
  }
  const { data: jobs } = await supabase
    .from("jobs")
    .select("job_no, quantity, net_minor, product_id")
    .eq("order_id", orderId)
    .is("archived_at", null)
    .order("job_no");
  const { data: payment } = await supabase
    .from("payments")
    .select("provider_payment_id")
    .eq("order_id", orderId)
    .eq("status", "paid")
    .maybeSingle();
  const { data: settings } = await supabase
    .from("settings")
    .select("key, value")
    .in("key", ["business", "vat_rate_bp"]);
  const businessRow = settings?.find((row) => row.key === "business")?.value;
  const vatRow = settings?.find((row) => row.key === "vat_rate_bp")?.value;
  const business =
    businessRow && typeof businessRow === "object"
      ? (businessRow as Record<string, unknown>)
      : {};
  const vatRateBp = typeof vatRow === "number" ? vatRow : 2000;
  const billing =
    order.billing && typeof order.billing === "object"
      ? (order.billing as Record<string, unknown>)
      : {};

  const lines = [];
  for (const job of jobs ?? []) {
    const { data: product } = await supabase
      .from("products")
      .select("name")
      .eq("id", job.product_id)
      .maybeSingle();
    lines.push({
      description: `J${job.job_no} ${product?.name ?? "Print job"} × ${job.quantity}`,
      netMinor: job.net_minor,
    });
  }

  const inserted = await supabase
    .from("invoices")
    .insert({
      order_id: orderId,
      data: {
        testMode: true,
        orderNumber: order.order_number,
        currency: order.currency,
        netMinor: order.net_minor,
        vatMinor: order.vat_minor,
        grossMinor: order.gross_minor,
        lines,
      },
    })
    .select("id, invoice_number, issued_at")
    .single();
  if (inserted.error || !inserted.data) {
    throw new Error("Could not issue invoice");
  }

  const pdfBytes = await renderInvoicePdf({
    invoiceNumber: inserted.data.invoice_number,
    issuedAt: inserted.data.issued_at.slice(0, 10),
    orderNumber: order.order_number,
    currency: order.currency,
    businessName: typeof business.name === "string" ? business.name : "Platen",
    businessLines: Array.isArray(business.addressLines)
      ? business.addressLines.filter((line): line is string => typeof line === "string")
      : [],
    vatNumber: typeof business.vatNumber === "string" ? business.vatNumber : "",
    customerName: typeof billing.name === "string" ? billing.name : "Customer",
    billingLines: addressLines(billing),
    paymentReference: payment?.provider_payment_id ?? "pending",
    vatRateBp,
    netMinor: order.net_minor,
    vatMinor: order.vat_minor,
    grossMinor: order.gross_minor,
    lines,
  });

  const pdfPath = `${order.account_id}/${inserted.data.id}.pdf`;
  const uploaded = await supabase.storage
    .from("invoices")
    .upload(pdfPath, pdfBytes, { contentType: "application/pdf", upsert: true });
  if (!uploaded.error) {
    await supabase.from("invoices").update({ pdf_path: pdfPath }).eq("id", inserted.data.id);
    return { invoiceNumber: inserted.data.invoice_number, pdfPath };
  }
  return { invoiceNumber: inserted.data.invoice_number, pdfPath: null };
}

function addressLines(billing: Record<string, unknown>): string[] {
  const keys = ["line1", "line2", "city", "postcode", "country"] as const;
  return keys
    .map((key) => billing[key])
    .filter((value): value is string => typeof value === "string" && value.length > 0);
}
