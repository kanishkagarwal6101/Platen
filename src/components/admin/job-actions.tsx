"use client";

import { useState } from "react";

export function AdminJobActions({
  jobId,
  nextStage,
  blockedReason,
}: {
  jobId: string;
  nextStage: string | null;
  blockedReason: string | null;
}) {
  const [notice, setNotice] = useState<string | null>(null);

  async function advance() {
    if (!nextStage) {
      return;
    }
    const response = await fetch(`/api/v1/admin/jobs/${jobId}/advance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: nextStage }),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not advance the job.";
      setNotice(message);
      return;
    }
    window.location.reload();
  }

  async function issueProof() {
    const response = await fetch(`/api/v1/admin/jobs/${jobId}/proofs`, {
      method: "POST",
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not issue a proof.";
      setNotice(message);
      return;
    }
    window.location.reload();
  }

  return (
    <div className="flex flex-col gap-3 border border-ink/15 bg-surface p-4">
      <button
        type="button"
        onClick={() => void issueProof()}
        className="inline-flex h-11 items-center justify-center rounded-[3px] border border-ink/20 px-4 text-sm"
      >
        Check upload and issue proof
      </button>
      <button
        type="button"
        disabled={!nextStage || Boolean(blockedReason)}
        onClick={() => void advance()}
        className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white disabled:opacity-50"
      >
        {nextStage ? `Advance to ${nextStage}` : "No further stage"}
      </button>
      {blockedReason ? <p className="text-sm text-warn">{blockedReason}</p> : null}
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
    </div>
  );
}
