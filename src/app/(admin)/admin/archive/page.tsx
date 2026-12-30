import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { QueueFilters } from "@/components/admin/queue-filters";
import { parseQueueQuery, queuePageCount } from "@/core/dashboard/queue-query";
import { requireAdmin } from "@/server/auth/session";
import { loadAdminQueue } from "@/server/dashboard/admin-queue";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminArchivePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const query = parseQueueQuery(await searchParams);
  const loaded = await loadDashboard(() => loadAdminQueue(query, { archive: true }));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const queue = loaded.data;
  const pages = queuePageCount(queue.total);
  return (
    <div className="flex flex-col gap-4">
      <QueueFilters
        action="/admin/archive"
        products={queue.products}
        values={query}
        archive
      />
      {queue.jobs.length === 0 ? (
        <EmptyState
          title="Archive is empty"
          body="Completed jobs stay searchable here. Print files remain admin-only."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {queue.jobs.map((job) => (
            <li key={job.id} className="border border-ink/15 bg-surface p-4">
              <Link href={`/admin/jobs/${job.id}`} className="text-ink">
                {job.orderNumber} · J{job.jobNo} · files {job.filesStatus}
              </Link>
              <p className="text-sm text-muted">
                {job.customerName} · {job.productName}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted">
        Page {query.page} of {pages} · {queue.total} jobs
      </p>
    </div>
  );
}
