import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { QueueFilters } from "@/components/admin/queue-filters";
import { parseQueueQuery, queuePageCount } from "@/core/dashboard/queue-query";
import { JOB_STAGES } from "@/core/pipeline/stages";
import { requireAdmin } from "@/server/auth/session";
import { loadAdminQueue } from "@/server/dashboard/admin-queue";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminQueuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const query = parseQueueQuery(await searchParams);
  const loaded = await loadDashboard(() => loadAdminQueue(query, { archive: false }));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const queue = loaded.data;
  const pages = queuePageCount(queue.total);
  return (
    <div className="flex flex-col gap-4">
      <QueueFilters action="/admin" products={queue.products} values={query} />
      {queue.jobs.length === 0 ? (
        <EmptyState
          title="Queue is empty"
          body="Saved jobs appear here by pipeline stage. Open a job to issue a proof or advance it."
        />
      ) : (
        <>
          <div className="hidden gap-3 lg:grid lg:grid-cols-5">
            {JOB_STAGES.filter((stage) => stage !== "completed").map((stage) => (
              <section key={stage} className="border border-ink/15 bg-surface p-3">
                <h2 className="text-sm uppercase tracking-[0.12em] text-muted">{stage}</h2>
                <ul className="mt-2 grid gap-2">
                  {queue.jobs
                    .filter((job) => job.stage === stage)
                    .map((job) => (
                      <li key={job.id}>
                        <Link href={`/admin/jobs/${job.id}`} className="text-sm text-ink">
                          {job.orderNumber} · J{job.jobNo}
                          <span className="block text-muted">
                            {job.customerName} · files {job.filesStatus}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
          <ul className="flex flex-col gap-3 lg:hidden">
            {queue.jobs.map((job) => (
              <li key={job.id} className="border border-ink/15 bg-surface p-4">
                <Link href={`/admin/jobs/${job.id}`} className="text-ink">
                  {job.orderNumber} · J{job.jobNo} · {job.stage} · files {job.filesStatus}
                </Link>
                <p className="text-sm text-muted">
                  {job.customerName} · {job.productName}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-sm text-muted">
        Page {query.page} of {pages} · {queue.total} jobs
      </p>
      <div className="flex gap-3 text-sm">
        {query.page > 1 ? (
          <Link href={`/admin?page=${query.page - 1}`} className="text-accent">
            Previous
          </Link>
        ) : null}
        {query.page < pages ? (
          <Link href={`/admin?page=${query.page + 1}`} className="text-accent">
            Next
          </Link>
        ) : null}
      </div>
    </div>
  );
}
