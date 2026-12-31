import { NextResponse } from "next/server";
import { z } from "zod";
import { validateDesign } from "@/core/constraints/validate-design";
import { designSchema } from "@/core/layout/design";
import { scoreDesign } from "@/core/preflight/score-design";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { loadSessionAssetMeta } from "@/server/assets/session-images";
import { loadAllGlyphFonts } from "@/server/fonts";
import { apiError } from "@/server/http/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  productSlug: z.string().min(1).max(80),
  design: designSchema,
  placeholders: z.record(z.string(), z.string()).optional(),
});

/** Shared constraint check so the API refuses the same designs as the browser. */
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
      apiError("INVALID_DESIGN", "The design JSON is not valid.", [
        ...parsed.error.issues,
      ]),
      { status: 422 },
    );
  }
  const found = await loadProductBySlug(parsed.data.productSlug);
  if (!found) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }
  const rules = {
    safeMm: found.division.product.config.print.safeMm,
    keepouts: found.division.product.config.print.keepouts,
  };
  const checked = validateDesign(parsed.data.design, rules);
  const scored = scoreDesign({
    design: parsed.data.design,
    fonts: loadAllGlyphFonts(),
    rules: { ...rules, dpi: found.division.product.config.print.dpi },
    placeholders: parsed.data.placeholders,
    assets: await loadSessionAssetMeta(parsed.data.design),
  });
  if (!checked.ok) {
    return NextResponse.json(
      apiError("INVALID_DESIGN", "This design cannot be printed.", [
        ...checked.issues,
      ]),
      { status: 422 },
    );
  }
  return NextResponse.json({ ok: true, score: scored });
}
