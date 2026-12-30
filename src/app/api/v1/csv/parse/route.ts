import { NextResponse } from "next/server";
import { z } from "zod";
import {
  csvByteLength,
  designFieldNames,
  parseCsvText,
  suggestColumnMapping,
} from "@/core/csv";
import { CSV_MAX_BYTES } from "@/core/csv/limits";
import { designSchema } from "@/core/layout/design";
import { apiError } from "@/server/http/errors";
import { consumeRateLimit } from "@/server/http/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  csvText: z.string().min(1),
  design: designSchema.optional(),
});

/** Local parse for reviewers. Does not store a CSV or create a job. */
export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!consumeRateLimit(`csv-parse:${ip}`, 30, 60_000)) {
    return NextResponse.json(apiError("RATE_LIMITED", "Too many CSV parses. Wait a minute."), {
      status: 429,
    });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(apiError("INVALID_JSON", "Send a JSON body."), { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(apiError("INVALID_CSV", "Send CSV text."), { status: 422 });
  }
  if (csvByteLength(parsed.data.csvText) > CSV_MAX_BYTES) {
    return NextResponse.json(apiError("CSV_TOO_LARGE", "CSV files are limited to 1 MB."), {
      status: 422,
    });
  }
  const csv = parseCsvText(parsed.data.csvText);
  if (!csv.ok) {
    return NextResponse.json(apiError(csv.code, csv.message), { status: 422 });
  }
  const fields = parsed.data.design ? designFieldNames(parsed.data.design) : [];
  return NextResponse.json({
    headers: csv.headers,
    rowCount: csv.rows.length,
    rows: csv.rows,
    requiredFields: fields,
    suggestedMapping: suggestColumnMapping(csv.headers, fields),
    stored: false,
  });
}
