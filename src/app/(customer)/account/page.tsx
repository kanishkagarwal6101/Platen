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
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid gap-5">
      {home.pendingProofs.length > 0 ? (
        <section className="glass p-6">
          <h2 className="text-2xl text-ink">Previews waiting for you</h2>
          <ul className="mt-3 grid gap-2">
            {home.pendingProofs.map((proof) => (
              <li key={proof.id}>
                <Link href={`/proofs/${proof.id}`} className="btn btn-primary">
                  Review version {proof.version}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          title="Nothing waiting for approval"
          body="When a preview is ready, it appears here first."
        />
      )}

      <section className="glass p-6">
        <h2 className="text-2xl text-ink">Jobs in progress</h2>
        {home.jobsInProgress.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Paid jobs that are not complete show here.{" "}
            <Link href="/" className="text-accent">
              Choose a product
            </Link>
          </p>
        ) : (
          <ul className="mt-3 grid gap-4">
            {home.jobsInProgress.map((job) =>
              isJobStage(job.stage) ? (
                <li key={job.id} className="grid gap-2">
                  <Link href={`/orders/${job.order_id}`} className="text-accent">
                    View order
                  </Link>
                  <StageTracker stage={job.stage} />
                </li>
              ) : null,
            )}
          </ul>
        )}
      </section>

      </div>

      <section className="glass p-6">
        <h2 className="text-2xl text-ink">Profile</h2>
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
        <Link href="/account/settings" className="btn btn-glass mt-5">
          Edit profile
        </Link>
      </section>
    </div>
  );
}
