import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { accountIdForUser } from "@/server/jobs/account";
import { loadCustomerProfile } from "@/server/dashboard/customer-data";
import { profileUpdateSchema, updateOwnProfile } from "@/server/dashboard/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUserApi();
    const loaded = await loadCustomerProfile(user.id);
    return NextResponse.json({
      id: user.id,
      email: user.email ?? null,
      fullName: user.profile.full_name,
      phone: loaded.profile?.phone ?? user.profile.phone,
      role: user.profile.role,
      status: user.profile.status,
      memberSince: user.profile.created_at,
      account: loaded.account,
    });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUserApi();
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
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_PROFILE", "Check the name, phone and address.");
    }
    await updateOwnProfile({
      userId: user.id,
      accountId,
      input: parsed.data,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
