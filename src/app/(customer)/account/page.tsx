import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { StageTracker } from "@/components/dashboard/stage-tracker";
import { isJobStage } from "@/core/pipeline/stages";
import { requireUser } from "@/server/auth/session";
import { loadCustomerHome, loadCustomerProfile } from "@/server/dashboard/customer-data";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountHomePage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  const user = await requireUser();
  const loaded = await loadDashboard(async () => ({
    home: await loadCustomerHome(),
    profile: await loadCustomerProfile(user.id),
  }));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const { home, profile } = loaded.data;

  return (
    <div className="flex flex-col gap-4">
      {home.pendingProofs.length > 0 ? (
        <section className="border border-ink/15 bg-surface p-6">
          <h2 className="text-xl text-ink">Proofs waiting for you</h2>
          <ul className="mt-3 grid gap-2">
            {home.pendingProofs.map((proof) => (
              <li key={proof.id}>
                <Link href={`/proofs/${proof.id}`} className="text-accent">
                  Version {proof.version} needs a decision
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          title="Nothing waiting on a proof"
          body="When a proof is ready, it appears here first."
        />
      )}

      <section className="border border-ink/15 bg-surface p-6">
        <h2 className="text-xl text-ink">Jobs in progress</h2>
        {home.jobsInProgress.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Paid jobs that are not complete show here.{" "}
            <Link href="/" className="text-accent">
              Configure a product
            </Link>
          </p>
        ) : (
          <ul className="mt-3 grid gap-4">
            {home.jobsInProgress.map((job) =>
              isJobStage(job.stage) ? (
                <li key={job.id} className="grid gap-2">
                  <Link href={`/orders/${job.order_id}`} className="text-ink">
                    J{job.job_no} · {job.stage} · files {job.files_status}
                  </Link>
                  <StageTracker stage={job.stage} />
                </li>
              ) : null,
            )}
          </ul>
        )}
      </section>

      <section className="border border-ink/15 bg-surface p-6">
        <h2 className="text-xl text-ink">Profile</h2>
        <dl className="mt-3 grid gap-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Name</dt>
            <dd>{user.profile.full_name || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Email</dt>
            <dd>{user.email ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Phone</dt>
            <dd>{profile.profile?.phone || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Status</dt>
            <dd className="capitalize">{user.profile.status}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Member since</dt>
            <dd>{user.profile.created_at.slice(0, 10)}</dd>
          </div>
        </dl>
        <Link href="/account/settings" className="mt-3 inline-block text-accent">
          Edit profile
        </Link>
      </section>
    </div>
  );
}
