import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountInvoicesPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  return (
    <EmptyState
      title="No invoices yet"
      body="A PDF invoice is issued when an order is paid. Downloads will use a short-lived signed URL."
    />
  );
}
