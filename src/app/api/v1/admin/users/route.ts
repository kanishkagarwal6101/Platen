import { NextResponse } from "next/server";
import { requireAdminApi } from "@/server/auth/session";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { searchUsers } from "@/server/dashboard/admin-users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi();
    const url = new URL(request.url);
    const users = await searchUsers(url.searchParams.get("q") ?? "");
    return NextResponse.json({ users });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
