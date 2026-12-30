"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReorderButton({
  endpoint,
  label = "Reorder",
}: {
  endpoint: string;
  label?: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reorder() {
    setBusy(true);
    setNotice(null);
    const response = await fetch(endpoint, { method: "POST" });
    const body: unknown = await response.json().catch(() => null);
    setBusy(false);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not reorder.";
      setNotice(message);
      return;
    }
    const result = body as {
      jobId: string;
      next: "checkout" | "configurator";
      changes?: string[];
      priceChanged?: boolean;
    };
    if (result.next === "configurator") {
      const changed = (result.changes ?? []).join(" ");
      router.push(
        `/design/${result.jobId}${changed ? `?changed=${encodeURIComponent(changed)}` : ""}`,
      );
      return;
    }
    router.push("/checkout");
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => void reorder()}
        className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white disabled:opacity-50"
      >
        {busy ? "Reordering…" : label}
      </button>
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
    </div>
  );
}
