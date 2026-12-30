import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError } from "@/server/http/auth-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUserApi();
    return NextResponse.json({
      id: user.id,
      email: user.email ?? null,
      fullName: user.profile.full_name,
      role: user.profile.role,
      status: user.profile.status,
    });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
