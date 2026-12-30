import Link from "next/link";
import { ShellHeader } from "@/components/ui/shell-header";
import { ConfigMissing } from "@/components/ui/config-missing";
import { EmptyState } from "@/components/ui/empty-state";
import { formatMinor } from "@/core/money";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";
import { accountIdForUser } from "@/server/jobs/account";
import { loadDraftCart } from "@/server/checkout/load-cart";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";

export const dynamic = "force-dynamic";

export default async function CartPage() {
  if (!getSupabasePublicConfig()) {
    return (
      <>
        <ShellHeader />
        <ConfigMissing area="cart" />
      </>
    );
  }
  const user = await requireUser();
  const accountId = await accountIdForUser(user.id);
  const cart = accountId ? await loadDraftCart(accountId) : { order: null, jobs: [] };
  const catalogue = await loadCatalogue();
  const currency = cart.order?.currency ?? catalogue.settings.currency;

  return (
    <>
      <ShellHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8"
      >
        <h1 className="text-3xl text-ink">Cart</h1>
        {cart.jobs.length === 0 ? (
          <EmptyState
            title="Cart is empty"
            body="Configure a product, save the job, and create a proof."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {cart.jobs.map((job) => (
              <li key={job.id} className="border border-ink/15 bg-surface p-4">
                <p className="text-ink">
                  J{job.jobNo} · {job.productName} · qty {job.quantity}
                </p>
                <p className="text-sm text-muted">
                  {job.artworkSource === "designer" ? "Designed in browser" : "Uploaded artwork"}
                  {job.proofStatus ? ` · proof ${job.proofStatus}` : " · no proof yet"}
                  {` · files ${job.filesStatus}`}
                </p>
                <p className="mt-2">{formatMinor(job.grossMinor, currency)}</p>
                {job.payBlock ? <p className="mt-2 text-sm text-warn">{job.payBlock}</p> : null}
                {job.artworkSource === "upload" && job.canPay ? (
                  <p className="mt-2 text-sm text-muted">
                    Uploaded artwork can be paid for before approval. Staff check the file, then you approve the proof.
                  </p>
                ) : null}
                <div className="mt-3 flex gap-3 text-sm">
                  <Link href={`/design/${job.id}`} className="text-accent">
                    Edit
                  </Link>
                  {job.proofId ? (
                    <Link href={`/proofs/${job.proofId}`} className="text-accent">
                      Review proof
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        {cart.jobs.length > 0 ? (
          <div className="flex items-center justify-between">
            <p>
              Total{" "}
              {formatMinor(
                cart.jobs.reduce((sum, job) => sum + job.grossMinor, 0),
                currency,
              )}
            </p>
            <Link
              href="/checkout"
              className="inline-flex h-11 items-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
            >
              Checkout
            </Link>
          </div>
        ) : (
          <Link href="/" className="text-accent">
            Browse products
          </Link>
        )}
      </main>
    </>
  );
}
