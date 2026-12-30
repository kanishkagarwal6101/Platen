"use client";

import { useMemo, useState } from "react";
import type { Design } from "@/core/layout/design";
import { designFieldNames, sampleCsv } from "@/core/csv";

type ParseResponse = {
  headers: string[];
  rowCount: number;
  rows: Record<string, string>[];
  requiredFields: string[];
  suggestedMapping: Record<string, string>;
  stored: boolean;
};

type ValidateResponse = {
  ok: boolean;
  issues: { message: string; rowNo: number }[];
  warnings: { message: string }[];
  included: { rowNo: number; values: Record<string, string> }[];
};

export function CsvPanel({
  design,
  productSlug,
  jobId,
  signedIn,
  supabaseConfigured,
}: {
  design: Design;
  productSlug: string;
  jobId?: string;
  signedIn: boolean;
  supabaseConfigured: boolean;
}) {
  const fields = useMemo(() => designFieldNames(design), [design]);
  const [csvText, setCsvText] = useState("");
  const [parsed, setParsed] = useState<ParseResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [excluded, setExcluded] = useState("");
  const [copiesPerRow, setCopiesPerRow] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function excludedRowNos(): number[] {
    return excluded
      .split(",")
      .map((part) => Number.parseInt(part.trim(), 10))
      .filter((value) => Number.isInteger(value) && value > 0);
  }

  async function onFile(file: File) {
    const text = await file.text();
    setCsvText(text);
    await parseLocal(text);
  }

  async function parseLocal(text: string) {
    setBusy(true);
    setNotice(null);
    const response = await fetch("/api/v1/csv/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText: text, design }),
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
          : "Could not parse the CSV.";
      setNotice(message);
      return;
    }
    const data = body as ParseResponse;
    setParsed(data);
    setMapping(data.suggestedMapping);
  }

  async function validateAndMaybeSave(confirm: boolean) {
    if (!parsed) {
      return;
    }
    setBusy(true);
    setNotice(null);
    const validate = await fetch("/api/v1/csv/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        design,
        headers: parsed.headers,
        rows: parsed.rows,
        mapping,
        requiredFields: fields,
        excludedRowNos: excludedRowNos(),
      }),
    });
    const validated = (await validate.json()) as ValidateResponse & {
      error?: { message?: string };
    };
    if (!validate.ok) {
      setBusy(false);
      setNotice(validated.issues?.[0]?.message ?? "Fix the CSV rows before proofing.");
      return;
    }

    const sheet = await fetch("/api/v1/csv/contact-sheet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productSlug,
        design,
        rows: validated.included,
      }),
    });
    if (sheet.ok) {
      const blob = await sheet.blob();
      setSheetUrl(URL.createObjectURL(blob));
    }

    if (confirm && jobId && signedIn && supabaseConfigured) {
      const saved = await fetch(`/api/v1/jobs/${jobId}/csv`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csvText,
          mapping,
          excludedRowNos: excludedRowNos(),
          copiesPerRow,
          confirm: true,
        }),
      });
      const savedBody: unknown = await saved.json().catch(() => null);
      setBusy(false);
      if (!saved.ok) {
        const message =
          typeof savedBody === "object" &&
          savedBody !== null &&
          "error" in savedBody &&
          typeof (savedBody as { error?: { message?: string } }).error?.message === "string"
            ? (savedBody as { error: { message: string } }).error.message
            : "Could not save the CSV on the job.";
        setNotice(message);
        return;
      }
      setNotice(`Saved ${validated.included.length} rows. Quantity updates to match.`);
      return;
    }

    setBusy(false);
    setNotice(
      jobId
        ? `Checked ${validated.included.length} rows locally.`
        : `Checked ${validated.included.length} rows. Save the job to attach this CSV.`,
    );
  }

  function downloadSample() {
    const blob = new Blob([sampleCsv(fields)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  if (fields.length === 0) {
    return (
      <div>
        <h2 className="text-sm text-muted">CSV merge</h2>
        <p className="mt-2 text-sm text-muted">
          Mark a text element as a CSV field, then upload a header row CSV.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <h2 className="text-sm text-muted">CSV merge</h2>
      <p className="text-sm text-muted">
        Fields: {fields.join(", ")}. Up to 500 rows and 1 MB. Values stay text, so 007
        remains 007.
      </p>
      <button
        type="button"
        className="h-11 border border-ink/20 text-sm"
        onClick={downloadSample}
      >
        Download sample CSV
      </button>
      <label className="text-sm">
        CSV file
        <input
          type="file"
          accept=".csv,text/csv"
          className="mt-1 block w-full text-sm"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void onFile(file);
            }
          }}
        />
      </label>
      {parsed ? (
        <>
          <p className="text-sm text-ink">{parsed.rowCount} rows</p>
          {fields.map((field) => (
            <label key={field} className="text-sm text-muted">
              Column for {field}
              <select
                className="mt-1 h-11 w-full border border-ink/20 px-2"
                value={mapping[field] ?? ""}
                onChange={(event) =>
                  setMapping((current) => ({ ...current, [field]: event.target.value }))
                }
              >
                <option value="">Choose a column</option>
                {parsed.headers.map((header) => (
                  <option key={header} value={header}>
                    {header}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="text-sm text-muted">
            Copies per row
            <input
              type="number"
              min={1}
              className="mt-1 h-11 w-full border border-ink/20 px-2"
              value={copiesPerRow}
              onChange={(event) => setCopiesPerRow(Number(event.target.value))}
            />
          </label>
          <label className="text-sm text-muted">
            Exclude rows (comma-separated numbers)
            <input
              className="mt-1 h-11 w-full border border-ink/20 px-2"
              value={excluded}
              onChange={(event) => setExcluded(event.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={busy}
            className="h-11 bg-accent text-sm text-white disabled:opacity-50"
            onClick={() => void validateAndMaybeSave(true)}
          >
            Check rows and preview contact sheet
          </button>
        </>
      ) : null}
      {notice ? <p className="text-sm text-ink">{notice}</p> : null}
      {sheetUrl ? (
        // Local contact sheet uses the same proof renderer as stored versions.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sheetUrl} alt="CSV contact sheet" className="w-full border border-ink/15" />
      ) : null}
    </div>
  );
}
