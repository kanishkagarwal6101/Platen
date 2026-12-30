import { NextResponse } from "next/server";
import { fromPriceGrossMinor } from "@/core/pricing/from-price";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { apiError } from "@/server/http/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalogue = await loadCatalogue();
    return NextResponse.json({
      source: catalogue.source,
      currency: catalogue.settings.currency,
      vatRateBp: catalogue.settings.vatRateBp,
      divisions: catalogue.divisions.map((division) => ({
        id: division.id,
        slug: division.slug,
        name: division.name,
        code: division.code,
        description: division.description,
        product: {
          id: division.product.id,
          slug: division.product.slug,
          name: division.product.name,
          config: division.product.config,
          fromGrossMinor: fromPriceGrossMinor({
            config: division.product.config,
            materials: division.product.materials,
            options: division.product.options,
            tiers: division.product.tiers,
            vatRateBp: catalogue.settings.vatRateBp,
          }),
        },
      })),
    });
  } catch {
    return NextResponse.json(
      apiError("CATALOGUE_UNAVAILABLE", "Could not load the catalogue."),
      { status: 500 },
    );
  }
}
