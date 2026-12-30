"use client";

import { useEffect, useState } from "react";

type FilesResponse = {
  filesStatus: string;
  reason: string;
  rowsDone?: number;
  rowsTotal?: number;
  printRunId?: string;
  error?: string | null;
  zipPath?: string;
  files: { id: string; kind: string; filename: string; url: string | null }[];
};

export function AdminJobFiles({ jobId }: { jobId: string }) {
  const [data, setData] = useState<FilesResponse | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const response = await fetch(`/api/v1/admin/jobs/${jobId}/files`);
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      setNotice("Could not load files.");
      return;
    }
    setData(body as FilesResponse);
  }

  useEffect(() => {
    let cancelled = false;
    async function tick() {
      const response = await fetch(`/api/v1/admin/jobs/${jobId}/files`);
      const body: unknown = await response.json().catch(() => null);
      if (cancelled) {
        return;
      }
      if (!response.ok) {
        setNotice("Could not load files.");
        return;
      }
      setData(body as FilesResponse);
    }
    void tick();
    const timer = window.setInterval(() => {
      void tick();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [jobId]);

  async function retry() {
    if (!data?.printRunId) {
      return;
    }
    const response = await fetch(`/api/v1/admin/print-runs/${data.printRunId}/retry`, {
      method: "POST",
    });
    if (!response.ok) {
      setNotice("Could not retry the print run.");
      return;
    }
    await load();
  }

  if (!data) {
    return <p className="text-sm text-muted">Loading files…</p>;
  }

  const progress =
    data.rowsTotal && data.rowsTotal > 1
      ? `Generating ${data.rowsDone ?? 0}/${data.rowsTotal}`
      : data.filesStatus;

  return (
    <div className="flex flex-col gap-3 glass p-5 sm:p-6">
      <h3 className="text-lg text-ink">Files</h3>
      <p className="text-sm text-muted">
        {data.filesStatus === "generating" ? progress : data.filesStatus}
        {data.reason ? ` · ${data.reason}` : ""}
      </p>
      {data.error ? <p className="text-sm text-danger">{data.error}</p> : null}
      {data.filesStatus === "ready" && data.zipPath ? (
        <a
          href={data.zipPath}
          className="btn btn-primary"
        >
          Download ZIP
        </a>
      ) : null}
      {data.filesStatus === "failed" ? (
        <button
          type="button"
          className="btn btn-glass"
          onClick={() => void retry()}
        >
          Retry print run
        </button>
      ) : null}
      <ul className="grid gap-1">
        {data.files.map((file) => (
          <li key={file.id} className="text-sm">
            {file.url ? (
              <a href={file.url} className="text-accent">
                {file.filename}
              </a>
            ) : (
              file.filename
            )}
          </li>
        ))}
      </ul>
      {notice ? <p className="text-sm text-danger">{notice}</p> : null}
    </div>
  );
}
