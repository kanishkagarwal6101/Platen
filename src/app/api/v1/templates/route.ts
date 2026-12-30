import { NextResponse } from "next/server";
import { z } from "zod";
import { loadProductBySlug } from "@/server/catalogue/load-catalogue";
import { apiError } from "@/server/http/errors";
import { loadTemplatesForProduct } from "@/server/templates/load-templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  product: z.string().min(1).max(80),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({ product: url.searchParams.get("product") });
  if (!parsed.success) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }
  const found = await loadProductBySlug(parsed.data.product);
  if (!found) {
    return NextResponse.json(apiError("NOT_FOUND", "Not found."), { status: 404 });
  }
  const templates = await loadTemplatesForProduct(
    found.division.product.id,
    found.division.product.slug,
  );
  return NextResponse.json({ templates });
}
