import "server-only";

import {
  stageSpansFromEvents,
  summarisePaidReport,
  type PaidReport,
} from "@/core/dashboard/reports";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export async function loadAdminReport(fromIso: string, toIso: string): Promise<PaidReport> {
  const supabase = createServiceSupabase();
  const fromTs = `${fromIso}T00:00:00.000Z`;
  const toTs = `${toIso}T23:59:59.999Z`;

  const rpc = await supabase.rpc("admin_paid_report", {
    from_ts: fromTs,
    to_ts: toTs,
  });
  throwIfDbUnavailable(rpc.error);

  const ordersQuery = await supabase
    .from("orders")
    .select("id, paid_at")
    .eq("status", "paid")
    .gte("paid_at", fromTs)
    .lte("paid_at", toTs);
  throwIfDbUnavailable(ordersQuery.error);
  if (ordersQuery.error) {
    throw new Error("Could not load paid orders for the report.");
  }

  const jobs = [];
  const events = [];
  for (const order of ordersQuery.data ?? []) {
    const jobsQuery = await supabase
      .from("jobs")
      .select("id, net_minor, gross_minor, stage, product_id")
      .eq("order_id", order.id)
      .is("archived_at", null);
    throwIfDbUnavailable(jobsQuery.error);
    for (const job of jobsQuery.data ?? []) {
      const { data: product } = await supabase
        .from("products")
        .select("name, division_id")
        .eq("id", job.product_id)
        .maybeSingle();
      const { data: division } = product
        ? await supabase
            .from("divisions")
            .select("name")
            .eq("id", product.division_id)
            .maybeSingle()
        : { data: null };
      jobs.push({
        orderId: order.id,
        paidAt: order.paid_at ?? "",
        netMinor: job.net_minor,
        grossMinor: job.gross_minor,
        divisionName: division?.name ?? "Unknown",
        productName: product?.name ?? "Print job",
        completed: job.stage === "completed",
      });
      const eventsQuery = await supabase
        .from("job_events")
        .select("job_id, to_stage, created_at")
        .eq("job_id", job.id)
        .order("created_at");
      throwIfDbUnavailable(eventsQuery.error);
      for (const event of eventsQuery.data ?? []) {
        events.push({
          jobId: event.job_id,
          toStage: event.to_stage,
          createdAt: event.created_at,
        });
      }
    }
  }

  const summarised = summarisePaidReport(jobs, stageSpansFromEvents(events));

  if (rpc.data && typeof rpc.data === "object") {
    const row = rpc.data as Record<string, unknown>;
    return {
      ...summarised,
      orderCount: typeof row.orderCount === "number" ? row.orderCount : summarised.orderCount,
      jobCount: typeof row.jobCount === "number" ? row.jobCount : summarised.jobCount,
      netMinor: typeof row.netMinor === "number" ? row.netMinor : summarised.netMinor,
      grossMinor: typeof row.grossMinor === "number" ? row.grossMinor : summarised.grossMinor,
      completedJobs:
        typeof row.completedJobs === "number" ? row.completedJobs : summarised.completedJobs,
    };
  }

  return summarised;
}
