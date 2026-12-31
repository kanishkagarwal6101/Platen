import Link from "next/link";
import { ShellHeader } from "@/components/ui/shell-header";
import { ConfigMissing } from "@/components/ui/config-missing";
import { RemoveJobButton } from "@/components/cart/remove-job-button";
import { proofStatusWords } from "@/core/pipeline/status-words";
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
  const [cart, catalogue] = await Promise.all([
    accountId ? loadDraftCart(accountId) : Promise.resolve({ order: null, jobs: [] }),
    loadCatalogue(),
  ]);
  const currency = cart.order?.currency ?? catalogue.settings.currency;

  return (
    <>
      <ShellHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-24 pt-12"
      >
        <h1 className="text-5xl text-ink">Cart</h1>
        {cart.jobs.length === 0 ? (
          <div className="glass flex flex-col items-start gap-5 p-6 sm:p-10">
            <div>
              <h2 className="text-2xl text-ink">Your cart is empty</h2>
              <p className="mt-2 max-w-md text-muted">
                Choose a product, design it, then save it here when you are ready to pay.
              </p>
            </div>
            <Link href="/#products" className="btn btn-primary">
              Browse products
            </Link>
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <ul className="flex flex-col gap-4">
              {cart.jobs.map((job) => (
                <li key={job.id} className="glass p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-2xl text-ink">{job.productName}</h2>
                      <p className="mt-1 text-sm text-muted">
                        Quantity {job.quantity} ·{" "}
                        {job.artworkSource === "designer" ? "Designed here" : "Uploaded artwork"}
                      </p>
                    </div>
                    <p className="font-heading text-2xl text-ink">
                      {formatMinor(job.grossMinor, currency)}
                    </p>
                  </div>
                  <p
                    className={`badge mt-4 ${job.proofStatus === "approved" || (job.artworkSource === "upload" && job.canPay) ? "badge-ok" : "badge-warn"}`}
                  >
                    {job.proofStatus
                      ? proofStatusWords(job.proofStatus)
                      : job.artworkSource === "upload"
                        ? job.canPay
                          ? "Artwork uploaded"
                          : "Artwork needed"
                        : "No proof yet"}
                  </p>
                  {job.payBlock ? (
                    <p className="mt-3 text-sm text-warn">{job.payBlock}</p>
                  ) : null}
                  {job.artworkSource === "upload" && job.canPay ? (
                    <p className="mt-3 text-sm text-muted">
                      You can pay for uploaded artwork now. We check the file, then you
                      approve the proof.
                    </p>
                  ) : null}
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {job.proofId && job.proofStatus !== "approved" ? (
                      <Link href={`/proofs/${job.proofId}`} className="btn btn-primary">
                        Review proof
                      </Link>
                    ) : null}
                    {job.proofId || job.canPay ? (
                      <Link href={`/design/${job.id}`} className="btn btn-glass">
                        {job.artworkSource === "upload" ? "Change artwork" : "Edit design"}
                      </Link>
                    ) : (
                      <Link href={`/design/${job.id}`} className="btn btn-primary">
                        {job.artworkSource === "upload" ? "Upload artwork" : "Finish and get proof"}
                      </Link>
                    )}
                    {job.proofId && job.proofStatus === "approved" ? (
                      <Link href={`/proofs/${job.proofId}`} className="btn btn-glass">
                        View approved proof
                      </Link>
                    ) : null}
                    <RemoveJobButton jobId={job.id} />
                  </div>
                </li>
              ))}
            </ul>
            <aside className="glass p-5 sm:p-6 lg:sticky lg:top-28">
              <h2 className="text-base text-muted">Total</h2>
              <p className="mt-1 font-heading text-4xl text-ink">
                {formatMinor(
                  cart.jobs.reduce((sum, job) => sum + job.grossMinor, 0),
                  currency,
                )}
              </p>
              <p className="mt-1 text-sm text-muted">VAT included</p>
              {cart.jobs.every((job) => job.canPay) ? (
                <Link href="/checkout" className="btn btn-primary mt-5 min-h-12 w-full">
                  Checkout
                </Link>
              ) : (
                <p className="mt-5 border-t border-white/10 pt-4 text-sm text-warn">
                  Finish the items marked above, then you can check out.
                </p>
              )}
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
