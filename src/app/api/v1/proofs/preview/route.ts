import { NextResponse } from "next/server";
import { z } from "zod";
import { parseDesign, designSchema } from "@/core/layout/design";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { apiError } from "@/server/http/errors";
import { loadSessionDesignImages } from "@/server/assets/session-images";
import { renderProofPng } from "@/server/proofs/render-proof";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  productSlug: z.string().min(1).max(80),
  design: designSchema,
  trim: z.boolean().optional(),
  bleed: z.boolean().optional(),
  safe: z.boolean().optional(),
  fields: z.record(z.string(), z.string()).optional(),
});

/** Local watermarked preview. Does not create a proof version or approve anything. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(apiError("INVALID_JSON", "Send a JSON body."), {
      status: 400,
    });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      apiError("INVALID_DESIGN", "Send a product and a design to preview."),
      { status: 422 },
    );
  }
  const found = await loadProductBySlug(parsed.data.productSlug);
  if (!found) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }
  try {
    const png = renderProofPng({
      design: parseDesign(parsed.data.design),
      bleedMm: found.division.product.config.print.bleedMm,
      safeMm: found.division.product.config.print.safeMm,
      colourMode: found.division.product.config.print.colourMode,
      images: await loadSessionDesignImages(
        parsed.data.design,
        found.division.product.config.print.colourMode,
      ),
      trim: parsed.data.trim,
      bleed: parsed.data.bleed,
      safe: parsed.data.safe,
      fields: parsed.data.fields,
    });
    return new NextResponse(Buffer.from(png.pngBytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not render the proof.";
    return NextResponse.json(apiError("RENDER_FAILED", message), { status: 422 });
  }
}
