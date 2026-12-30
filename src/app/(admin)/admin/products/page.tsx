import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminProductsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  return (
    <EmptyState
      title="Products"
      body="Catalogue rows are seeded. Editing config, materials, options, and tiers lands later. Existing jobs keep their own snapshot."
    />
  );
}
