import { NextResponse } from "next/server";
import { requireAdminApi } from "@/server/auth/session";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { listAdminProducts } from "@/server/dashboard/admin-catalogue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdminApi();
    const products = await listAdminProducts();
    return NextResponse.json({ products });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
