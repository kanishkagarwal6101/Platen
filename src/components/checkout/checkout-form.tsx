"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatMinor } from "@/core/money";

type Address = {
  name: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
};

const empty: Address = {
  name: "",
  line1: "",
  line2: "",
  city: "",
  postcode: "",
  country: "United Kingdom",
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: () => void) => void;
    };
  }
}

export function CheckoutForm({ currency }: { currency: string }) {
  const router = useRouter();
  const [billing, setBilling] = useState<Address>(empty);
  const [delivery, setDelivery] = useState<Address>(empty);
  const [acceptPriceChange, setAcceptPriceChange] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function field(
    label: string,
    value: string,
    onChange: (value: string) => void,
  ) {
    return (
      <label className="flex flex-col gap-1 text-sm">
        {label}
        <input
          className="h-11 border border-ink/20 px-2"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    );
  }

  async function pay() {
    setBusy(true);
    setNotice(null);
    const response = await fetch("/api/v1/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ billing, delivery, acceptPriceChange }),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      setBusy(false);
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Checkout could not start.";
      const details =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        Array.isArray((body as { error?: { details?: unknown } }).error?.details)
          ? ((body as { error: { details: { oldGrossMinor?: number; newGrossMinor?: number }[] } })
              .error.details)
          : [];
      const priceLines = details
        .filter(
          (item) =>
            typeof item.oldGrossMinor === "number" && typeof item.newGrossMinor === "number",
        )
        .map(
          (item) =>
            `Was ${formatMinor(item.oldGrossMinor!, currency)}, now ${formatMinor(item.newGrossMinor!, currency)}.`,
        );
      setNotice([message, ...priceLines].join(" "));
      return;
    }
    const started = body as {
      orderId: string;
      providerOrderId: string;
      amountMinor: number;
      currency: string;
      keyId: string;
    };

    await loadCheckoutScript();
    if (!window.Razorpay) {
      setBusy(false);
      setNotice("Razorpay Checkout did not load.");
      return;
    }
    async function releaseLock() {
      await fetch("/api/v1/checkout/unlock", { method: "POST" }).catch(() => undefined);
    }
    const checkout = new window.Razorpay({
      key: started.keyId,
      amount: started.amountMinor,
      currency: started.currency,
      order_id: started.providerOrderId,
      name: "Digital Heroes",
      handler: async (result: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        const verified = await fetch("/api/v1/checkout/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            providerOrderId: result.razorpay_order_id,
            providerPaymentId: result.razorpay_payment_id,
            signature: result.razorpay_signature,
          }),
        });
        if (!verified.ok) {
          setNotice("Payment could not be verified. If you were charged, the webhook will still complete the order.");
          setBusy(false);
          return;
        }
        router.push(`/orders/${started.orderId}`);
      },
      modal: {
        ondismiss: () => {
          void releaseLock();
          setBusy(false);
          setNotice("Payment was closed. The cart is unchanged. Try again when you are ready.");
        },
      },
    });
    checkout.on("payment.failed", () => {
      void releaseLock();
      setBusy(false);
      setNotice("Payment failed. The cart is unchanged. Try again when you are ready.");
    });
    checkout.open();
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-3 border border-ink/15 bg-surface p-4">
        <h2 className="text-xl">Billing</h2>
        {field("Name", billing.name, (name) => setBilling({ ...billing, name }))}
        {field("Address", billing.line1, (line1) => setBilling({ ...billing, line1 }))}
        {field("Address line 2", billing.line2, (line2) => setBilling({ ...billing, line2 }))}
        {field("City", billing.city, (city) => setBilling({ ...billing, city }))}
        {field("Postcode", billing.postcode, (postcode) => setBilling({ ...billing, postcode }))}
        {field("Country", billing.country, (country) => setBilling({ ...billing, country }))}
      </section>
      <section className="grid gap-3 border border-ink/15 bg-surface p-4">
        <h2 className="text-xl">Delivery</h2>
        {field("Name", delivery.name, (name) => setDelivery({ ...delivery, name }))}
        {field("Address", delivery.line1, (line1) => setDelivery({ ...delivery, line1 }))}
        {field("Address line 2", delivery.line2, (line2) => setDelivery({ ...delivery, line2 }))}
        {field("City", delivery.city, (city) => setDelivery({ ...delivery, city }))}
        {field("Postcode", delivery.postcode, (postcode) => setDelivery({ ...delivery, postcode }))}
        {field("Country", delivery.country, (country) => setDelivery({ ...delivery, country }))}
      </section>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={acceptPriceChange}
          onChange={(event) => setAcceptPriceChange(event.target.checked)}
        />
        If the price changed, I accept the new total
      </label>
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => void pay()}
        className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white disabled:opacity-50"
      >
        Pay with Razorpay
      </button>
    </div>
  );
}

function loadCheckoutScript(): Promise<void> {
  if (window.Razorpay) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay script failed"));
    document.body.appendChild(script);
  });
}
