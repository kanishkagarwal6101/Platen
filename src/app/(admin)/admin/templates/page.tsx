import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminTemplatesPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  return (
    <EmptyState
      title="Templates"
      body="Three templates per product are seeded. Creating templates in the designer is a later phase."
    />
  );
}
