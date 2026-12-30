import "server-only";

import {
  accountingCsv,
  type AccountingLine,
} from "@/core/accounting/csv";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export type AccountingExporter = {
  exportPaidOrders(fromIso: string, toIso: string): Promise<string>;
};

export function createCsvAccountingExporter(): AccountingExporter {
  return {
    async exportPaidOrders(fromIso: string, toIso: string): Promise<string> {
      const supabase = createServiceSupabase();
      const { data: orders, error } = await supabase
        .from("orders")
        .select("id, order_number, account_id, placed_by, currency, paid_at, billing")
        .eq("status", "paid")
        .gte("paid_at", fromIso)
        .lte("paid_at", toIso);
      if (error) {
        throw new Error("Could not load paid orders.");
      }

      const { data: settings } = await supabase
        .from("settings")
        .select("key, value")
        .eq("key", "account_codes")
        .maybeSingle();
      const codes =
        settings?.value && typeof settings.value === "object"
          ? (settings.value as Record<string, unknown>)
          : {};
      const accountCode = typeof codes.sales === "string" ? codes.sales : "200";
      const taxType =
        typeof codes.taxType === "string" ? codes.taxType : "20% (VAT on Income)";

      const lines: AccountingLine[] = [];
      for (const order of orders ?? []) {
        const { data: invoice } = await supabase
          .from("invoices")
          .select("invoice_number, issued_at")
          .eq("order_id", order.id)
          .maybeSingle();
        const { data: jobs } = await supabase
          .from("jobs")
          .select("job_no, quantity, net_minor, product_id")
          .eq("order_id", order.id)
          .is("archived_at", null)
          .order("job_no");
        const { data: account } = await supabase
          .from("accounts")
          .select("name")
          .eq("id", order.account_id)
          .maybeSingle();
        const email = await customerEmail(order.placed_by);
        const billing =
          order.billing && typeof order.billing === "object"
            ? (order.billing as Record<string, unknown>)
            : {};
        const contactName =
          typeof billing.name === "string"
            ? billing.name
            : (account?.name ?? "Customer");
        const invoiceDate = (invoice?.issued_at ?? order.paid_at ?? "").slice(0, 10);

        for (const job of jobs ?? []) {
          const { data: product } = await supabase
            .from("products")
            .select("name")
            .eq("id", job.product_id)
            .maybeSingle();
          lines.push({
            contactName,
            emailAddress: email ?? "",
            invoiceNumber: invoice?.invoice_number ?? "",
            reference: order.order_number,
            invoiceDate,
            dueDate: invoiceDate,
            description: `J${job.job_no} ${product?.name ?? "Print job"} qty ${job.quantity}`,
            quantity: 1,
            unitAmountMinor: job.net_minor,
            accountCode,
            taxType,
            currency: order.currency,
          });
        }
      }
      return accountingCsv(lines);
    },
  };
}

async function customerEmail(userId: string): Promise<string | null> {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data.user?.email) {
    return null;
  }
  return data.user.email;
}
