import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { checkoutSchema, startCheckout } from "@/server/checkout/start-checkout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireUserApi();
    if (user.profile.role === "admin") {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const accountId = await accountIdForUser(user.id);
    if (!accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Send a JSON body.");
    }
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_CHECKOUT", "Check the billing and delivery addresses.");
    }
    const started = await startCheckout({
      accountId,
      userId: user.id,
      input: parsed.data,
    });
    return NextResponse.json(started);
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
