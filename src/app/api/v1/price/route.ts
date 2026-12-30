import { NextResponse } from "next/server";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { apiError } from "@/server/http/errors";
import { consumeRateLimit } from "@/server/http/rate-limit";
import {
  PriceResolveError,
  priceRequestSchema,
  resolvePrice,
} from "@/server/pricing/resolve-price";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  if (!consumeRateLimit(`price:${ip}`, 60, 60_000)) {
    return NextResponse.json(
      apiError("RATE_LIMITED", "Too many price checks. Wait a minute and try again."),
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      apiError("INVALID_JSON", "Send a JSON body with the configuration."),
      { status: 400 },
    );
  }

  const parsed = priceRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      apiError("INVALID_CONFIG", "Check the size, quantity, material, and options.", [
        ...parsed.error.issues,
      ]),
      { status: 422 },
    );
  }

  try {
    const found = await loadProductBySlug(parsed.data.productSlug);
    if (!found) {
      return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
    }
    const priced = resolvePrice(
      found.division.product,
      found.snapshot.settings,
      parsed.data,
    );
    return NextResponse.json(priced);
  } catch (error) {
    if (error instanceof PriceResolveError) {
      return NextResponse.json(apiError(error.code, error.message, error.details), {
        status: error.status,
      });
    }
    return NextResponse.json(
      apiError("CATALOGUE_UNAVAILABLE", "Could not price that job."),
      { status: 500 },
    );
  }
}
