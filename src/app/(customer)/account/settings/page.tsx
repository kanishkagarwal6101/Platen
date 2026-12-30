import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountSettingsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  const user = await requireUser();
  return (
    <EmptyState
      title="Profile settings"
      body={`Signed in as ${user.email ?? user.profile.full_name}. Name, phone, and billing address edits land with the dashboard phase. Role and status cannot be changed from this screen.`}
    />
  );
}
