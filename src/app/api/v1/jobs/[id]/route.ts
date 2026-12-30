import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { handleAuthRouteError, jsonError } from "@/server/http/auth-response";
import { createUserSupabase } from "@/server/supabase/user-client";
import { accountIdForUser } from "@/server/jobs/account";
import {
  JobWriteError,
  jobWriteSchema,
  updateQuoteJob,
} from "@/server/jobs/save-job";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireUserApi();
    const { id } = await context.params;
    const parsed = idSchema.safeParse(id);
    if (!parsed.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    const supabase = await createUserSupabase();
    const { data, error } = await supabase
      .from("jobs")
      .select(
        "id, order_id, job_no, product_id, config, quantity, stage, files_status, artwork_source, working_design, needs_staff_check, created_at",
      )
      .eq("id", parsed.data)
      .maybeSingle();

    if (error || !data) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }

    // Customers see files_status only, never production paths (SPEC §5.3).
    return NextResponse.json({ job: data });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUserApi();
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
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
    await updateQuoteJob({
      userId: user.id,
      accountId,
      jobId: parsedId.data,
      input: parsed.data,
    });
    return NextResponse.json({ ok: true });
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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUserApi();
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const accountId = await accountIdForUser(user.id);
    if (!accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const { createServiceSupabase } = await import("@/server/supabase/admin-client");
    const supabase = createServiceSupabase();
    const { data: job } = await supabase
      .from("jobs")
      .select("id, order_id, stage")
      .eq("id", parsedId.data)
      .maybeSingle();
    if (!job) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    const { data: order } = await supabase
      .from("orders")
      .select("account_id, status")
      .eq("id", job.order_id)
      .maybeSingle();
    if (!order || order.account_id !== accountId) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    if (job.stage !== "quote" || order.status !== "draft") {
      return jsonError(409, "JOB_LOCKED", "This job can no longer be removed.");
    }
    await supabase.from("jobs").delete().eq("id", job.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
