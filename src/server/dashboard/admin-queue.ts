import "server-only";

import {
  QUEUE_PAGE_SIZE,
  queueOffset,
  type QueueQuery,
} from "@/core/dashboard/queue-query";
import { isJobStage, type JobStage } from "@/core/pipeline/stages";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export type AdminQueueJob = {
  id: string;
  jobNo: number;
  stage: JobStage;
  filesStatus: string;
  artworkSource: string;
  createdAt: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  productId: string;
  productName: string;
};

export async function loadAdminQueue(
  query: QueueQuery,
  options: { archive: boolean },
): Promise<{ jobs: AdminQueueJob[]; total: number; products: { id: string; name: string }[] }> {
  const supabase = createServiceSupabase();
  const productsQuery = await supabase
    .from("products")
    .select("id, name")
    .order("name");
  throwIfDbUnavailable(productsQuery.error);

  let jobsQuery = supabase
    .from("jobs")
    .select(
      "id, job_no, stage, files_status, artwork_source, created_at, order_id, product_id, archived_at",
      { count: "exact" },
    );

  if (options.archive) {
    jobsQuery = jobsQuery.eq("stage", "completed");
  } else {
    jobsQuery = jobsQuery.neq("stage", "completed").is("archived_at", null);
  }
  if (query.stage && !options.archive) {
    jobsQuery = jobsQuery.eq("stage", query.stage);
  }
  if (query.product) {
    jobsQuery = jobsQuery.eq("product_id", query.product);
  }
  if (query.from) {
    jobsQuery = jobsQuery.gte("created_at", `${query.from}T00:00:00.000Z`);
  }
  if (query.to) {
    jobsQuery = jobsQuery.lte("created_at", `${query.to}T23:59:59.999Z`);
  }

  const fetched = await jobsQuery.order("created_at", { ascending: false });
  throwIfDbUnavailable(fetched.error);
  if (fetched.error) {
    throw new Error("Could not load the queue.");
  }

  const assembled: AdminQueueJob[] = [];
  for (const job of fetched.data ?? []) {
    if (!isJobStage(job.stage)) {
      continue;
    }
    const { data: order } = await supabase
      .from("orders")
      .select("id, order_number, account_id, placed_by")
      .eq("id", job.order_id)
      .maybeSingle();
    const { data: product } = await supabase
      .from("products")
      .select("name")
      .eq("id", job.product_id)
      .maybeSingle();
    let customerName = "Customer";
    if (order?.placed_by) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", order.placed_by)
        .maybeSingle();
      customerName = profile?.full_name || customerName;
    }
    assembled.push({
      id: job.id,
      jobNo: job.job_no,
      stage: job.stage,
      filesStatus: job.files_status,
      artworkSource: job.artwork_source,
      createdAt: job.created_at,
      orderId: job.order_id,
      orderNumber: order?.order_number ?? "—",
      customerName,
      productId: job.product_id,
      productName: product?.name ?? "Print job",
    });
  }

  const needle = query.q.toLowerCase();
  const customerNeedle = query.customer.toLowerCase();
  const filtered = assembled.filter((job) => {
    const matchesQ =
      needle.length === 0 ||
      job.orderNumber.toLowerCase().includes(needle) ||
      job.customerName.toLowerCase().includes(needle);
    const matchesCustomer =
      customerNeedle.length === 0 ||
      job.customerName.toLowerCase().includes(customerNeedle);
    return matchesQ && matchesCustomer;
  });

  const offset = queueOffset(query.page, QUEUE_PAGE_SIZE);
  return {
    jobs: filtered.slice(offset, offset + QUEUE_PAGE_SIZE),
    total: filtered.length,
    products: productsQuery.data ?? [],
  };
}
