import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { decisionWords, proofStatusWords } from "@/core/pipeline/status-words";
import { requireUser } from "@/server/auth/session";
import { loadCustomerProofs } from "@/server/dashboard/customer-data";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountProofsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  const loaded = await loadDashboard(() => loadCustomerProofs());
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const proofs = loaded.data;
  if (proofs.pending.length === 0 && proofs.history.length === 0) {
    return (
      <EmptyState
        title="Nothing waiting for approval"
        body="When a proof is ready, it will show here with its version."
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="text-xl text-ink">Active proofs</h2>
        {proofs.pending.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No proofs are waiting.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {proofs.pending.map((proof) => (
              <li key={proof.id} className="glass p-5 sm:p-6">
                <Link href={`/proofs/${proof.id}`} className="text-ink">
                  Version {proof.version} · {proofStatusWords(proof.status)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="text-xl text-ink">Version history</h2>
        <ul className="mt-3 flex flex-col gap-3">
          {proofs.history.map((proof) => (
            <li key={proof.id} className="glass p-5 sm:p-6">
              <Link href={`/proofs/${proof.id}`} className="text-ink">
                Version {proof.version} · {proofStatusWords(proof.status)}
              </Link>
              <ul className="mt-2 grid gap-1 text-sm text-muted">
                {proof.decisions.map((decision) => (
                  <li key={decision.id}>
                    {decisionWords(decision.decision)} by {decision.decidedByName} on{" "}
                    {decision.decided_at.slice(0, 10)}
                    {decision.comment ? ` · ${decision.comment}` : ""}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
