import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountProofsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  return (
    <EmptyState
      title="No proofs waiting"
      body="When a proof is ready, it will show here with its version and whether it still needs a decision."
    />
  );
}
