import { notFound } from "next/navigation";
import { z } from "zod";
import { nextAdminStage } from "@/core/pipeline/advance";
import { isJobStage } from "@/core/pipeline/stages";
import { AdminJobActions } from "@/components/admin/job-actions";
import { requireAdmin } from "@/server/auth/session";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { jobUnlockState } from "@/server/print/unlock-files";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export default async function AdminJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    notFound();
  }
  const supabase = createServiceSupabase();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, job_no, stage, files_status, artwork_source, needs_staff_check, quantity")
    .eq("id", parsed.data)
    .maybeSingle();
  if (!job || !isJobStage(job.stage)) {
    notFound();
  }
  const next = nextAdminStage(job.stage);
  const unlock = await jobUnlockState(job.id);
  let blocked: string | null = null;
  if (next === "production") {
    if (job.files_status !== "ready") {
      blocked = unlock.unlocked
        ? "Print files are not ready yet."
        : unlock.reason;
    }
  }
  if (next === "proof") {
    blocked = "Issue a proof version to move this job to proof.";
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl text-ink">Job J{job.job_no}</h2>
      <p className="text-sm text-muted">
        Stage {job.stage} · files {job.files_status} · {job.artwork_source}
        {job.needs_staff_check ? " · staff check needed" : ""}
      </p>
      <AdminJobActions jobId={job.id} nextStage={next} blockedReason={blocked} />
    </div>
  );
}
