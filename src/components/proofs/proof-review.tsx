"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export type ProofReviewProps = {
  proofId: string | null;
  version: number | null;
  status: string | null;
  snapshotHash: string | null;
  previewUrl: string | null;
  widthMm: number;
  heightMm: number;
  mirrorNote: boolean;
  localPreview: boolean;
  productSlug?: string;
  designJson?: string;
  contactSheetUrl?: string | null;
  csvRowsJson?: string | null;
};

export function ProofReview(props: ProofReviewProps) {
  const [trim, setTrim] = useState(true);
  const [bleed, setBleed] = useState(true);
  const [safe, setSafe] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [comment, setComment] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [approved, setApproved] = useState(props.status === "approved");
  const [busy, setBusy] = useState(false);

  const [localSrc, setLocalSrc] = useState(props.previewUrl);
  const [rowQuery, setRowQuery] = useState("");
  const csvRows = props.csvRowsJson
    ? (JSON.parse(props.csvRowsJson) as { rowNo: number; values: Record<string, string> }[])
    : [];
  const visibleRows = csvRows.filter((row) => {
    const needle = rowQuery.trim().toLowerCase();
    if (!needle) {
      return true;
    }
    if (String(row.rowNo) === needle) {
      return true;
    }
    return Object.values(row.values).some((value) => value.toLowerCase().includes(needle));
  });

  async function showRow(rowNo: number) {
    if (!props.proofId) {
      return;
    }
    const response = await fetch(`/api/v1/proofs/${props.proofId}/row?rowNo=${rowNo}`);
    if (!response.ok) {
      setNotice("Could not render that CSV row.");
      return;
    }
    const blob = await response.blob();
    setLocalSrc(URL.createObjectURL(blob));
  }

  useEffect(() => {
    if (props.localPreview) {
      void refreshLocalPreview({ trim, bleed, safe });
    }
    // First paint of a local draft preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshLocalPreview(marks: {
    trim: boolean;
    bleed: boolean;
    safe: boolean;
  }) {
    if (!props.localPreview || !props.productSlug || !props.designJson) {
      return;
    }
    const response = await fetch("/api/v1/proofs/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productSlug: props.productSlug,
        design: JSON.parse(props.designJson) as unknown,
        trim: marks.trim,
        bleed: marks.bleed,
        safe: marks.safe,
      }),
    });
    if (!response.ok) {
      setNotice("Could not render the proof preview.");
      return;
    }
    const blob = await response.blob();
    setLocalSrc(URL.createObjectURL(blob));
  }

  async function approve() {
    if (!props.proofId || !props.snapshotHash) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const response = await fetch(`/api/v1/proofs/${props.proofId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmed, snapshotHash: props.snapshotHash }),
    });
    const body: unknown = await response.json().catch(() => null);
    setBusy(false);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not approve the proof.";
      setNotice(message);
      return;
    }
    setApproved(true);
  }

  async function requestChanges() {
    if (!props.proofId || !props.snapshotHash) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const response = await fetch(`/api/v1/proofs/${props.proofId}/request-changes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment, snapshotHash: props.snapshotHash }),
    });
    const body: unknown = await response.json().catch(() => null);
    setBusy(false);
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error?: { message?: string } }).error?.message === "string"
          ? (body as { error: { message: string } }).error.message
          : "Could not send the change request.";
      setNotice(message);
      return;
    }
    setNotice("Changes requested. Edit the artwork and issue the next version.");
  }

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8"
    >
      <div>
        <p className="text-sm uppercase tracking-[0.16em] text-muted">Proof</p>
        <h1 className="mt-1 text-3xl text-ink">
          {props.version ? `Version ${props.version}` : "Preview"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {props.widthMm} × {props.heightMm} mm
          {props.status ? ` · ${props.status}` : ""}
        </p>
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={trim}
            onChange={(event) => {
              const next = event.target.checked;
              setTrim(next);
              void refreshLocalPreview({ trim: next, bleed, safe });
            }}
          />
          Trim
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={bleed}
            onChange={(event) => {
              const next = event.target.checked;
              setBleed(next);
              void refreshLocalPreview({ trim, bleed: next, safe });
            }}
          />
          Bleed
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={safe}
            onChange={(event) => {
              const next = event.target.checked;
              setSafe(next);
              void refreshLocalPreview({ trim, bleed, safe: next });
            }}
          />
          Safe area
        </label>
      </div>

      <div className="border border-ink/15 bg-surface p-4">
        {localSrc ? (
          // Preview is a watermarked PNG from the same layout engine as print.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            id="proof-preview"
            src={localSrc}
            alt="Watermarked proof"
            className="mx-auto max-h-[70vh] w-auto"
          />
        ) : (
          <p className="text-muted">No preview is available for this proof yet.</p>
        )}
      </div>

      {props.contactSheetUrl ? (
        <div className="border border-ink/15 bg-surface p-4">
          <h2 className="text-sm text-muted">Contact sheet</h2>
          {/* Contact sheet is a watermarked proof of first, last, and longest rows. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={props.contactSheetUrl}
            alt="CSV contact sheet proof"
            className="mt-3 w-full"
          />
        </div>
      ) : null}

      {csvRows.length > 0 ? (
        <div className="border border-ink/15 bg-surface p-4">
          <h2 className="text-sm text-muted">Search rows</h2>
          <input
            className="mt-2 h-11 w-full border border-ink/20 px-3 text-sm"
            value={rowQuery}
            onChange={(event) => setRowQuery(event.target.value)}
            placeholder="Search by row number, name, or number"
          />
          <ul className="mt-3 grid max-h-48 gap-1 overflow-auto">
            {visibleRows.slice(0, 50).map((row) => (
              <li key={row.rowNo}>
                <button
                  type="button"
                  className="h-11 w-full border border-ink/15 px-3 text-left text-sm"
                  onClick={() => void showRow(row.rowNo)}
                >
                  Row {row.rowNo}: {Object.values(row.values).join(" · ")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {props.mirrorNote ? (
        <p className="text-sm text-muted">
          The production file for this stamp is mirrored. This proof stays readable.
        </p>
      ) : null}

      {approved ? (
        <p className="approval-stamp" role="status">
          Approved v{props.version}
        </p>
      ) : null}

      {notice ? <p className="text-sm text-ink">{notice}</p> : null}

      {props.localPreview ? (
        <p className="text-sm text-muted">
          This is a local preview. Saving a job and approving a proof need an account
          and a stored version.{" "}
          <Link href="/signup" className="text-accent">
            Create an account
          </Link>
        </p>
      ) : (
        <div className="flex flex-col gap-4 border border-ink/15 bg-surface p-4">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            I have checked spelling, numbers and layout
          </label>
          <button
            type="button"
            disabled={!confirmed || busy || props.status !== "pending"}
            onClick={() => void approve()}
            className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white disabled:opacity-50"
          >
            Approve proof
          </button>
          <label className="text-sm text-muted" htmlFor="proof-changes">
            Request changes
            <textarea
              id="proof-changes"
              className="mt-1 w-full border border-ink/20 p-2 text-ink"
              rows={3}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={busy || comment.trim().length === 0 || props.status !== "pending"}
            onClick={() => void requestChanges()}
            className="inline-flex h-11 items-center justify-center rounded-[3px] border border-ink/20 px-4 text-sm"
          >
            Request changes
          </button>
          <Link href="/cart" className="text-sm text-accent">
            Go to cart
          </Link>
        </div>
      )}
    </main>
  );
}
