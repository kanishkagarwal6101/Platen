import { redirect } from "next/navigation";
import { ShellHeader } from "@/components/ui/shell-header";
import { ConfigMissing } from "@/components/ui/config-missing";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { requireUser } from "@/server/auth/session";
import { loadDraftCart } from "@/server/checkout/load-cart";
import { accountIdForUser } from "@/server/jobs/account";
import { formatMinor } from "@/core/money";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { getRazorpayConfig, getSupabasePublicConfig } from "@/server/env";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  if (!getSupabasePublicConfig()) {
    return (
      <>
        <ShellHeader />
        <ConfigMissing area="checkout" />
      </>
    );
  }
  const user = await requireUser();
  const razorpay = Boolean(getRazorpayConfig());
  const accountId = await accountIdForUser(user.id);
  const [cart, catalogue] = await Promise.all([
    accountId ? loadDraftCart(accountId) : Promise.resolve({ order: null, jobs: [] }),
    loadCatalogue(),
  ]);
  // Nothing to pay for: the cart page explains what to do next.
  if (cart.jobs.length === 0) {
    redirect("/cart");
  }
  const currency = cart.order?.currency ?? catalogue.settings.currency;

  return (
    <>
      <ShellHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-24 pt-12"
      >
        <h1 className="text-5xl text-ink">Checkout</h1>
        {!razorpay ? (
          <p className="rounded-2xl border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger">
            Razorpay keys are missing. Checkout returns 503 and does not mark an order paid.
          </p>
        ) : null}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <CheckoutForm currency={currency} />
          <aside className="glass p-5 max-lg:order-first sm:p-6 lg:sticky lg:top-28">
            <h2 className="text-2xl text-ink">Your order</h2>
            <ul className="mt-4 grid gap-3 text-sm">
              {cart.jobs.map((job) => (
                <li key={job.id} className="flex justify-between gap-4">
                  <span>
                    {job.productName}
                    <span className="block text-muted">Quantity {job.quantity}</span>
                  </span>
                  <span className="shrink-0">{formatMinor(job.grossMinor, currency)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-baseline justify-between border-t border-white/10 pt-4">
              <span className="text-muted">Total with VAT</span>
              <span className="font-heading text-3xl text-ink">
                {formatMinor(
                  cart.jobs.reduce((sum, job) => sum + job.grossMinor, 0),
                  currency,
                )}
              </span>
            </div>
            <p className="mt-4 text-sm text-muted">
              Card details go straight to Razorpay. We never see them.
            </p>
          </aside>
        </div>
      </main>
    </>
  );
}
