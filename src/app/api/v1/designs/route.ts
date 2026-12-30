import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { listDesignsForAccount } from "@/server/dashboard/designs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUserApi();
    const accountId = await accountIdForUser(user.id);
    if (!accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const designs = await listDesignsForAccount(accountId);
    return NextResponse.json({ designs });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
