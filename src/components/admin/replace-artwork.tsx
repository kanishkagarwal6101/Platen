"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiMessage } from "@/lib/api-message";

/** For files we cannot proof automatically, or a corrected version sent by email. */
export function ReplaceArtwork({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const endpoint = `/api/v1/admin/jobs/${jobId}/artwork`;

  function post(body: Record<string, unknown>) {
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  async function send(file: File) {
    setBusy(true);
    setNotice(null);
    try {
      const start = await post({ step: "start", bytes: file.size });
      if (!start.ok) {
        setNotice({ ok: false, text: await apiMessage(start, "Could not start the upload.") });
        return;
      }
      const { signedUrl, path } = (await start.json()) as { signedUrl: string; path: string };
      const put = await fetch(signedUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!put.ok) {
        setNotice({ ok: false, text: "The file did not reach storage." });
        return;
      }
      const attach = await post({ step: "attach", path });
      if (!attach.ok) {
        setNotice({ ok: false, text: await apiMessage(attach, "The file was not accepted.") });
        return;
      }
      setNotice({ ok: true, text: "Artwork replaced. Issue a proof so the customer can approve it." });
      router.refresh();
    } catch {
      setNotice({ ok: false, text: "The upload did not finish. Try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-white/10 pt-4">
      <label className="text-sm">
        Replace artwork
        <span className="block text-muted">
          PDF, SVG or PNG. Earlier proofs stop counting and print files lock until the
          customer approves the new version.
        </span>
        <input
          type="file"
          accept=".pdf,.svg,.png,application/pdf,image/svg+xml,image/png"
          className="mt-2 block w-full text-sm"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void send(file);
            }
            event.target.value = "";
          }}
        />
      </label>
      {busy ? <p className="mt-2 text-sm text-muted">Uploading and checking…</p> : null}
      {notice ? (
        <p role="status" className={`mt-2 text-sm ${notice.ok ? "text-ok" : "text-danger"}`}>
          {notice.text}
        </p>
      ) : null}
    </div>
  );
}
