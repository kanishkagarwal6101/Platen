import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountHomePage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  const user = await requireUser();

  return (
    <div className="flex flex-col gap-4">
      <EmptyState
        title="What needs you now"
        body="Proofs waiting for approval will appear here first, then jobs in progress. Checkout and the designer land in later phases."
      />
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
            <dt className="text-muted">Status</dt>
            <dd className="capitalize">{user.profile.status}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Role</dt>
            <dd className="capitalize">{user.profile.role}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
