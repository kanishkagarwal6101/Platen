import { NextResponse } from "next/server";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { accountIdForUser } from "@/server/jobs/account";
import {
  createQuoteJob,
  JobWriteError,
  jobWriteSchema,
} from "@/server/jobs/save-job";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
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
    const parsed = jobWriteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_JOB",
            message: "Check the job configuration and design.",
            details: parsed.error.issues,
          },
        },
        { status: 422 },
      );
    }
    const created = await createQuoteJob({
      userId: user.id,
      accountId,
      input: parsed.data,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof JobWriteError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
            details: error.details,
          },
        },
        { status: error.status },
      );
    }
    return handleAuthRouteError(error);
  }
}
