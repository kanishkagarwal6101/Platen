"use client";

import { useState } from "react";

export function ReopenProof({ jobId }: { jobId: string }) {
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  async function reopen() {
    const response = await fetch(`/api/v1/admin/jobs/${jobId}/reopen`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not reopen the proof.";
      setNotice(message);
      return;
    }
    window.location.reload();
  }

  return (
    <div className="flex flex-col gap-2 glass p-5 sm:p-6">
      <h3 className="text-lg text-ink">Reopen proof</h3>
      <p className="text-sm text-muted">
        Allowed only before production. Files lock again until a new version is approved.
      </p>
      <label className="text-sm">
        Reason
        <input
          className="mt-1 field w-full"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <button
        type="button"
        onClick={() => void reopen()}
        className="btn btn-glass"
      >
        Reopen with this reason
      </button>
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
    </div>
  );
}
