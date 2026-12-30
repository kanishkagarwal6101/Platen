import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountOrdersPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  return (
    <EmptyState
      title="No orders yet"
      body="Paid orders and drafts will list here. Configure a product from the hub when the catalogue pages land."
    />
  );
}
