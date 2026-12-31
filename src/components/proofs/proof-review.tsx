"use client";

import { proofStatusWords } from "@/core/pipeline/status-words";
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
      setNotice("Could not draw the proof.");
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
          : "Could not approve this proof.";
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
    setNotice("Changes requested. The next version will appear under Proofs in your account.");
  }

  const guides = [
    { label: "Cut line", on: trim, next: (on: boolean) => ({ trim: on, bleed, safe }), set: setTrim },
    { label: "Bleed", on: bleed, next: (on: boolean) => ({ trim, bleed: on, safe }), set: setBleed },
    { label: "Safe area", on: safe, next: (on: boolean) => ({ trim, bleed, safe: on }), set: setSafe },
  ];

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-24 pt-12"
    >
      <div>
        <h1 className="text-5xl text-ink">
          {props.localPreview ? "Proof preview" : "Review your proof"}
        </h1>
        <p className="mt-3 text-muted">
          {props.version ? `Version ${props.version} · ` : ""}
          {props.widthMm} × {props.heightMm} mm
          {props.status ? ` · ${proofStatusWords(props.status)}` : ""}
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-6">
          <div className="glass p-4 sm:p-6">
            <div className="flex flex-wrap gap-2">
              {guides.map((guide) => (
                <label key={guide.label} className="choice min-h-11">
                  <input
                    type="checkbox"
                    checked={guide.on}
                    onChange={(event) => {
                      guide.set(event.target.checked);
                      void refreshLocalPreview(guide.next(event.target.checked));
                    }}
                  />
                  {guide.label}
                </label>
              ))}
            </div>
            <div className="well mt-4 grid min-h-64 place-items-center p-4 sm:p-8">
              {localSrc ? (
                // Preview is a watermarked PNG from the same layout engine as print.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  id="proof-preview"
                  src={localSrc}
                  alt="Watermarked proof"
                  className="max-h-[65vh] w-auto max-w-full rounded-md"
                />
              ) : (
                <p className="text-muted">No proof is available yet.</p>
              )}
            </div>
            {props.mirrorNote ? (
              <p className="mt-4 text-sm text-muted">
                The production file for this stamp is mirrored. This proof stays readable.
              </p>
            ) : null}
          </div>

          {props.contactSheetUrl ? (
            <div className="glass p-5 sm:p-6">
              <h2 className="text-2xl text-ink">Sample rows</h2>
              {/* Contact sheet is a watermarked proof of first, last, and longest rows. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={props.contactSheetUrl}
                alt="Proof of sample CSV rows"
                className="mt-4 w-full rounded-2xl"
              />
            </div>
          ) : null}

          {csvRows.length > 0 ? (
            <div className="glass p-5 sm:p-6">
              <label className="text-2xl text-ink" htmlFor="proof-rows">
                Find a row
              </label>
              <input
                id="proof-rows"
                className="field mt-3 w-full"
                value={rowQuery}
                onChange={(event) => setRowQuery(event.target.value)}
                placeholder="Row number, name, or number"
              />
              <ul className="mt-3 grid max-h-64 gap-2 overflow-auto">
                {visibleRows.slice(0, 50).map((row) => (
                  <li key={row.rowNo}>
                    <button
                      type="button"
                      className="choice w-full text-left"
                      onClick={() => void showRow(row.rowNo)}
                    >
                      Row {row.rowNo}: {Object.values(row.values).join(" · ")}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <aside className="glass flex flex-col gap-4 p-5 sm:p-6 lg:sticky lg:top-28">
          {approved ? (
            <p className="approval-stamp my-3" role="status">
              Approved v{props.version}
            </p>
          ) : null}
          {notice ? (
            <p className="text-sm text-ink" role="status">
              {notice}
            </p>
          ) : null}
          {props.localPreview ? (
            <>
              <h2 className="text-2xl text-ink">Happy with it?</h2>
              <p className="text-sm text-muted">
                Go back to the designer to change it or save it to your cart. You approve
                the final version before we print.
              </p>
              <Link
                href={`/design/draft?product=${encodeURIComponent(props.productSlug ?? "")}`}
                className="btn btn-primary"
              >
                Back to the designer
              </Link>
            </>
          ) : (
            <>
              <h2 className="text-2xl text-ink">
                {approved ? "Ready for the next step" : "Ready to print?"}
              </h2>
              {approved ? null : (
                <>
                  <label className="choice items-start py-3">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                    />
                    I have checked spelling, numbers and layout
                  </label>
                  <button
                    type="button"
                    disabled={!confirmed || busy || props.status !== "pending"}
                    onClick={() => void approve()}
                    className="btn btn-primary min-h-12"
                  >
                    Approve proof
                  </button>
                  <div className="border-t border-white/10 pt-4">
                    <label className="text-sm text-muted" htmlFor="proof-changes">
                      Something wrong? Tell us what to change.
                    </label>
                    <textarea
                      id="proof-changes"
                      className="field mt-2 w-full"
                      rows={3}
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                    />
                    <button
                      type="button"
                      disabled={
                        busy || comment.trim().length === 0 || props.status !== "pending"
                      }
                      onClick={() => void requestChanges()}
                      className="btn btn-glass mt-2 w-full"
                    >
                      Request changes
                    </button>
                  </div>
                </>
              )}
              <Link href="/cart" className={approved ? "btn btn-primary" : "btn btn-glass"}>
                Go to cart
              </Link>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
