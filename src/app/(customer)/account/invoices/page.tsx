import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { InvoiceDownload } from "@/components/dashboard/invoice-download";
import { formatMinor } from "@/core/money";
import { requireUser } from "@/server/auth/session";
import { loadCustomerInvoices } from "@/server/dashboard/customer-data";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountInvoicesPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  const loaded = await loadDashboard(() => loadCustomerInvoices());
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const invoices = loaded.data;
  if (invoices.length === 0) {
    return (
      <EmptyState
        title="No invoices yet"
        body="A PDF invoice is issued when an order is paid. Downloads use a short-lived signed URL."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {invoices.map((invoice) => (
        <li key={invoice.orderId} className="border border-ink/15 bg-surface p-4">
          <p className="text-ink">
            {invoice.invoiceNumber ?? "Invoice pending"} · {invoice.orderNumber}
          </p>
          <p className="text-sm text-muted">
            {formatMinor(invoice.grossMinor, invoice.currency)}
            {invoice.issuedAt ? ` · ${invoice.issuedAt.slice(0, 10)}` : ""}
          </p>
          <p className="mt-1 text-sm text-muted">TEST MODE: not a valid tax invoice</p>
          <div className="mt-3">
            <InvoiceDownload orderId={invoice.orderId} />
          </div>
        </li>
      ))}
    </ul>
  );
}
