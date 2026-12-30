import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminGalleryPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  return (
    <EmptyState
      title="Gallery"
      body="Sample-work gallery rows are seeded. Image files and the public gallery page land in later phases."
    />
  );
}
