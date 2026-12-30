import { NextResponse } from "next/server";
import { z } from "zod";
import { validateCsvMerge } from "@/core/csv";
import { designSchema } from "@/core/layout/design";
import { loadAllGlyphFonts } from "@/server/fonts";
import { apiError } from "@/server/http/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  design: designSchema,
  headers: z.array(z.string()).min(1),
  rows: z.array(z.record(z.string(), z.string())).max(500),
  mapping: z.record(z.string(), z.string()),
  requiredFields: z.array(z.string()),
  excludedRowNos: z.array(z.number().int().positive()).optional(),
});

/** Local row validation. Does not store a proof. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(apiError("INVALID_JSON", "Send a JSON body."), { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(apiError("INVALID_CSV", "Send a design, rows, and a mapping."), {
      status: 422,
    });
  }
  const result = validateCsvMerge({
    design: parsed.data.design,
    fonts: loadAllGlyphFonts(),
    headers: parsed.data.headers,
    rows: parsed.data.rows,
    mapping: parsed.data.mapping,
    requiredFields: parsed.data.requiredFields,
    excludedRowNos: parsed.data.excludedRowNos,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
