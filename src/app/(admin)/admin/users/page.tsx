import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminUsersPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  return (
    <EmptyState
      title="Users"
      body="Search, role changes, and disable or enable land with the production dashboard. An admin cannot remove their own admin role."
    />
  );
}
