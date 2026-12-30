"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatMinor } from "@/core/money";
import { APP_NAME } from "@/lib/brand";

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
  country: "India",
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
  const [billingSame, setBillingSame] = useState(true);
  const [acceptPriceChange, setAcceptPriceChange] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function addressFields(
    group: "shipping" | "billing",
    value: Address,
    onChange: (next: Address) => void,
  ) {
    const rows: {
      key: keyof Address;
      label: string;
      autoComplete: string;
      wide?: boolean;
    }[] = [
      { key: "name", label: "Full name", autoComplete: "name", wide: true },
      { key: "line1", label: "Address", autoComplete: "address-line1", wide: true },
      {
        key: "line2",
        label: "Flat, floor or landmark (optional)",
        autoComplete: "address-line2",
        wide: true,
      },
      { key: "city", label: "City", autoComplete: "address-level2" },
      { key: "postcode", label: "Postcode or PIN", autoComplete: "postal-code" },
      { key: "country", label: "Country", autoComplete: "country-name", wide: true },
    ];
    return (
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {rows.map((row) => (
          <label
            key={row.key}
            className={`flex flex-col gap-1.5 text-sm text-muted ${row.wide ? "sm:col-span-2" : ""}`}
          >
            {row.label}
            <input
              className="field"
              autoComplete={`${group} ${row.autoComplete}`}
              value={value[row.key]}
              onChange={(event) => onChange({ ...value, [row.key]: event.target.value })}
            />
          </label>
        ))}
      </div>
    );
  }

  async function pay() {
    setBusy(true);
    setNotice(null);
    const response = await fetch("/api/v1/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        billing: billingSame ? delivery : billing,
        delivery,
        acceptPriceChange,
      }),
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
      name: APP_NAME,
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
        if (verified.ok || (await orderIsPaid(started.orderId))) {
          router.push(`/orders/${started.orderId}`);
          return;
        }
        const paid = await waitForPaidOrder(started.orderId);
        if (paid) {
          router.push(`/orders/${started.orderId}`);
          return;
        }
        const body: unknown = await verified.json().catch(() => null);
        const message =
          typeof body === "object" &&
          body !== null &&
          "error" in body &&
          typeof (body as { error?: { message?: string } }).error?.message === "string"
            ? (body as { error: { message: string } }).error.message
            : "Payment went through at Razorpay, but this page could not confirm it yet.";
        setNotice(
          `${message} Open your account in a moment. If the order is listed as paid, you do not need to pay again.`,
        );
        setBusy(false);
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
    <div className="flex flex-col gap-5">
      <section className="glass p-5 sm:p-8">
        <h2 className="text-2xl text-ink">Where should we send it?</h2>
        {addressFields("shipping", delivery, setDelivery)}
      </section>
      <section className="glass p-5 sm:p-8">
        <h2 className="text-2xl text-ink">Billing address</h2>
        <label className="choice mt-4">
          <input
            type="checkbox"
            checked={billingSame}
            onChange={(event) => setBillingSame(event.target.checked)}
          />
          Same as delivery
        </label>
        {billingSame ? null : addressFields("billing", billing, setBilling)}
      </section>
      <label className="choice">
        <input
          type="checkbox"
          checked={acceptPriceChange}
          onChange={(event) => setAcceptPriceChange(event.target.checked)}
        />
        If the price has changed since I saved it, use the new total
      </label>
      {notice ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {notice}
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => void pay()}
        className="btn btn-primary min-h-13 text-base"
      >
        {busy ? "Please wait…" : "Pay with Razorpay"}
      </button>
    </div>
  );
}

async function orderIsPaid(orderId: string): Promise<boolean> {
  const response = await fetch(`/api/v1/orders/${orderId}`).catch(() => null);
  if (!response?.ok) {
    return false;
  }
  const body: unknown = await response.json().catch(() => null);
  return (
    typeof body === "object" &&
    body !== null &&
    "order" in body &&
    typeof (body as { order?: { status?: string } }).order?.status === "string" &&
    (body as { order: { status: string } }).order.status === "paid"
  );
}

async function waitForPaidOrder(orderId: string): Promise<boolean> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await new Promise((resolve) => {
      window.setTimeout(resolve, 750);
    });
    if (await orderIsPaid(orderId)) {
      return true;
    }
  }
  return false;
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
