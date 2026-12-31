import { NextResponse } from "next/server";
import { z } from "zod";
import { designFieldNames } from "@/core/csv";
import { csvSnapshotRowSchema } from "@/core/csv/snapshot";
import { designSchema } from "@/core/layout/design";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { apiError } from "@/server/http/errors";
import { loadSessionDesignImages } from "@/server/assets/session-images";
import { renderContactSheetPng } from "@/server/proofs/contact-sheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  productSlug: z.string().min(1).max(80),
  design: designSchema,
  rows: z.array(csvSnapshotRowSchema).min(1).max(500),
});

/** Local contact-sheet proof. Does not create a stored version. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(apiError("INVALID_JSON", "Send a JSON body."), { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(apiError("INVALID_CSV", "Send a design and included CSV rows."), {
      status: 422,
    });
  }
  const found = await loadProductBySlug(parsed.data.productSlug);
  if (!found) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }
  try {
    const sheet = await renderContactSheetPng({
      design: parsed.data.design,
      rows: parsed.data.rows,
      fields: designFieldNames(parsed.data.design),
      bleedMm: found.division.product.config.print.bleedMm,
      safeMm: found.division.product.config.print.safeMm,
      colourMode: found.division.product.config.print.colourMode,
      images: await loadSessionDesignImages(
        parsed.data.design,
        found.division.product.config.print.colourMode,
      ),
    });
    return new NextResponse(Buffer.from(sheet.pngBytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not render the contact sheet.";
    return NextResponse.json(apiError("RENDER_FAILED", message), { status: 422 });
  }
}
