"use client";

import { useState } from "react";

export function InvoiceDownload({ orderId }: { orderId: string }) {
  const [notice, setNotice] = useState<string | null>(null);

  async function download() {
    setNotice(null);
    const response = await fetch(`/api/v1/orders/${orderId}/invoice`);
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      setNotice("Invoice is not available.");
      return;
    }
    const url =
      typeof body === "object" &&
      body !== null &&
      "invoice" in body &&
      typeof (body as { invoice?: { url?: string | null } }).invoice?.url === "string"
        ? (body as { invoice: { url: string } }).invoice.url
        : null;
    if (!url) {
      setNotice("The invoice PDF is not stored yet.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void download()}
        className="inline-flex h-11 items-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
      >
        Download PDF
      </button>
      {notice ? <p className="mt-2 text-sm text-danger">{notice}</p> : null}
    </div>
  );
}
