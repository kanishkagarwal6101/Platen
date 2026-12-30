import { NextResponse } from "next/server";
import { z } from "zod";
import { isJobStage } from "@/core/pipeline/stages";
import { requireAdminApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { advanceJob } from "@/server/pipeline/advance-job";
import { queueEmail } from "@/server/email/notify";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const bodySchema = z.object({
  to: z.string(),
  note: z.string().max(500).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    const { id } = await context.params;
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) {
      return jsonError(404, "NOT_FOUND", "Not found.");
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Send a JSON body.");
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success || !isJobStage(parsed.data.to)) {
      return jsonError(422, "INVALID_STAGE", "Name the next pipeline stage.");
    }
    const moved = await advanceJob({
      jobId: parsedId.data,
      to: parsed.data.to,
      actor: "admin",
      actorId: admin.id,
      note: parsed.data.note,
    });

    if (moved.to === "production" || moved.to === "completed") {
      const supabase = createServiceSupabase();
      const { data: job } = await supabase
        .from("jobs")
        .select("id, order_id")
        .eq("id", parsedId.data)
        .maybeSingle();
      if (job) {
        const { data: order } = await supabase
          .from("orders")
          .select("placed_by, order_number")
          .eq("id", job.order_id)
          .maybeSingle();
        if (order) {
          const { data: user } = await supabase.auth.admin.getUserById(order.placed_by);
          const email = user.user?.email;
          if (email) {
            await queueEmail({
              to: email,
              template: moved.to === "production" ? "production_started" : "job_completed",
              dedupeKey:
                moved.to === "production"
                  ? `job:${job.id}:production`
                  : `job:${job.id}:completed`,
              text:
                moved.to === "production"
                  ? `Production started for order ${order.order_number}.`
                  : `Order ${order.order_number} is complete.`,
              actionPath: `/orders/${job.order_id}`,
              actionLabel: "View the order",
              orderId: job.order_id,
              jobId: job.id,
            });
          }
        }
      }
    }

    return NextResponse.json(moved);
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
