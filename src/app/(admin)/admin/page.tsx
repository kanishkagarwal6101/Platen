import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminQueuePage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  return (
    <EmptyState
      title="Queue is empty"
      body="Jobs will appear here by pipeline stage. Search, filters, and advancing a job land with the production dashboard."
    />
  );
}
