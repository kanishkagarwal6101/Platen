import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { galleryImageSrc, sampleWorkCaption } from "@/core/gallery/gallery-item";
import { requireAdmin } from "@/server/auth/session";
import { listAdminGallery } from "@/server/dashboard/admin-catalogue";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminGalleryPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const loaded = await loadDashboard(() => listAdminGallery());
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const items = loaded.data;
  if (items.length === 0) {
    return (
      <EmptyState
        title="Gallery is empty"
        body="Sample-work gallery rows are seeded. Titles can be edited from the API."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.id} className="border border-ink/15 bg-surface p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={galleryImageSrc(item.image_path)}
            alt={`${sampleWorkCaption(item.is_sample)}: ${item.title}`}
            className="mb-3 h-32 w-full object-contain"
          />
          <p className="text-ink">{item.title}</p>
          <p className="text-sm text-muted">
            {sampleWorkCaption(item.is_sample)} · sort {item.sort_order}
          </p>
        </li>
      ))}
    </ul>
  );
}
