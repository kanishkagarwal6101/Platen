import Papa from "papaparse";
import { CSV_MAX_BYTES, CSV_MAX_ROWS } from "./limits";

export type CsvRow = Record<string, string>;

export type ParseCsvSuccess = {
  ok: true;
  headers: string[];
  rows: CsvRow[];
};

export type ParseCsvFailure = {
  ok: false;
  code:
    | "CSV_TOO_LARGE"
    | "CSV_EMPTY"
    | "CSV_NO_HEADER"
    | "CSV_TOO_MANY_ROWS"
    | "CSV_PARSE_ERROR";
  message: string;
};

export type ParseCsvResult = ParseCsvSuccess | ParseCsvFailure;

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function asText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

/**
 * Parse a UTF-8 CSV. Values stay text so `007` is not coerced to 7.
 * Handles a BOM, quoted commas, blank lines, and Windows line endings.
 */
export function parseCsvText(raw: string): ParseCsvResult {
  const text = stripBom(raw);
  if (text.trim().length === 0) {
    return { ok: false, code: "CSV_EMPTY", message: "The CSV is empty." };
  }

  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    dynamicTyping: false,
    transformHeader: (header) => header.trim(),
  });

  const fields = (parsed.meta.fields ?? []).map((field) => field.trim());
  if (fields.length === 0 || fields.every((field) => field.length === 0)) {
    return {
      ok: false,
      code: "CSV_NO_HEADER",
      message: "The CSV needs a header row.",
    };
  }
  if (fields.some((field) => field.length === 0)) {
    return {
      ok: false,
      code: "CSV_NO_HEADER",
      message: "The CSV needs a header row with a name in every column.",
    };
  }

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      ok: false,
      code: "CSV_PARSE_ERROR",
      message: parsed.errors[0]?.message ?? "Could not parse the CSV.",
    };
  }

  const rows: CsvRow[] = [];
  for (const record of parsed.data) {
    const row: CsvRow = {};
    let anyValue = false;
    for (const header of fields) {
      const value = asText(record[header]);
      row[header] = value;
      if (value.length > 0) {
        anyValue = true;
      }
    }
    if (anyValue) {
      rows.push(row);
    }
  }

  if (rows.length === 0) {
    return { ok: false, code: "CSV_EMPTY", message: "The CSV has a header but no data rows." };
  }
  if (rows.length > CSV_MAX_ROWS) {
    return {
      ok: false,
      code: "CSV_TOO_MANY_ROWS",
      message: `CSV files are limited to ${CSV_MAX_ROWS} rows.`,
    };
  }

  return { ok: true, headers: fields, rows };
}

export function parseCsvBytes(bytes: Uint8Array): ParseCsvResult {
  if (bytes.byteLength > CSV_MAX_BYTES) {
    return {
      ok: false,
      code: "CSV_TOO_LARGE",
      message: "CSV files are limited to 1 MB.",
    };
  }
  const text = new TextDecoder("utf-8").decode(bytes);
  return parseCsvText(text);
}

export function csvByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}
