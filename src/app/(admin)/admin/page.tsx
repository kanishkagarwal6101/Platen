import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export default async function AdminQueuePage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const supabase = createServiceSupabase();
  const { data: jobs, error } = await supabase
    .from("jobs")
    .select("id, job_no, stage, files_status, artwork_source, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return (
      <EmptyState
        title="Queue unavailable"
        body="Apply supabase/migrations and seed.sql, then reload. Catalogue pages fall back to seed when tables are missing; the admin queue needs the live schema."
      />
    );
  }

  if (!jobs || jobs.length === 0) {
    return (
      <EmptyState
        title="Queue is empty"
        body="Saved jobs appear here by pipeline stage. Open a job to issue a proof or advance it."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((job) => (
        <li key={job.id} className="border border-ink/15 bg-surface p-4">
          <Link href={`/admin/jobs/${job.id}`} className="text-ink">
            J{job.job_no} · {job.stage} · files {job.files_status} · {job.artwork_source}
          </Link>
        </li>
      ))}
    </ul>
  );
}
