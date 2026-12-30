import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountDesignsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  return (
    <EmptyState
      title="No saved designs"
      body="Approving a proof will save the artwork here, with its configuration and print-readiness score."
    />
  );
}
