import "server-only";

import { PipelineError } from "@/server/pipeline/errors";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { refreshDraftCartPrices } from "@/server/checkout/refresh-draft-cart";

/**
 * job_events is append-only, so a cart remove cannot hard-delete the job.
 * archived_at hides the unpaid quote from the cart, checkout, and the admin queue (D-46).
 */
export async function removeDraftJob(args: {
  accountId: string;
  jobId: string;
}): Promise<void> {
  const supabase = createServiceSupabase();
  const { data: job } = await supabase
    .from("jobs")
    .select("id, order_id, stage, archived_at")
    .eq("id", args.jobId)
    .maybeSingle();
  if (!job || job.archived_at) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  const { data: order } = await supabase
    .from("orders")
    .select("account_id, status")
    .eq("id", job.order_id)
    .maybeSingle();
  if (!order || order.account_id !== args.accountId) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (job.stage !== "quote" || order.status !== "draft") {
    throw new PipelineError(409, "JOB_LOCKED", "This item can no longer be removed.");
  }

  const removed = await supabase
    .from("jobs")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", job.id)
    .eq("stage", "quote")
    .is("archived_at", null);
  if (removed.error) {
    throw new PipelineError(500, "DELETE_FAILED", "Could not remove this item.");
  }

  await refreshDraftCartPrices(job.order_id);
}
