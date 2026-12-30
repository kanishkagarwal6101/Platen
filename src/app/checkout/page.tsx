import { ShellHeader } from "@/components/ui/shell-header";
import { ConfigMissing } from "@/components/ui/config-missing";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { requireUser } from "@/server/auth/session";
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
  await requireUser();
  const razorpay = Boolean(getRazorpayConfig());
  const catalogue = await loadCatalogue();

  return (
    <>
      <ShellHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8"
      >
        <h1 className="text-3xl text-ink">Checkout</h1>
        <p className="text-sm text-muted">
          The server re-prices every job. Card details stay with Razorpay.
        </p>
        {!razorpay ? (
          <p className="border border-danger px-4 py-3 text-sm text-danger">
            Razorpay keys are missing. Checkout returns 503 and does not mark an order paid.
          </p>
        ) : null}
        <CheckoutForm currency={catalogue.settings.currency} />
      </main>
    </>
  );
}
