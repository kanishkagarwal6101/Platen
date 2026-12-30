import { NextResponse } from "next/server";
import { z } from "zod";
import { fromPriceGrossMinor } from "@/core/pricing/from-price";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { apiError } from "@/server/http/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const slugSchema = z.string().min(1).max(80);

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }

  try {
    const found = await loadProductBySlug(parsed.data);
    if (!found) {
      return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
    }
    const { snapshot, division } = found;
    return NextResponse.json({
      source: snapshot.source,
      currency: snapshot.settings.currency,
      vatRateBp: snapshot.settings.vatRateBp,
      division: {
        id: division.id,
        slug: division.slug,
        name: division.name,
        description: division.description,
      },
      product: {
        ...division.product,
        fromGrossMinor: fromPriceGrossMinor({
          config: division.product.config,
          materials: division.product.materials,
          options: division.product.options,
          tiers: division.product.tiers,
          vatRateBp: snapshot.settings.vatRateBp,
        }),
      },
    });
  } catch {
    return NextResponse.json(
      apiError("CATALOGUE_UNAVAILABLE", "Could not load the catalogue."),
      { status: 500 },
    );
  }
}
