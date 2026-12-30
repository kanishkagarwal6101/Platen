import "server-only";

import { canPayForJob } from "@/core/pipeline/checkout-gate";
import { latestProof } from "@/core/pipeline/unlock";
import { hashesMatch } from "@/server/proofs/hash";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { refreshDraftCartPrices } from "./refresh-draft-cart";

export async function loadDraftCart(accountId: string) {
  const supabase = createServiceSupabase();
  const { data: draft } = await supabase
    .from("orders")
    .select("id")
    .eq("account_id", accountId)
    .eq("status", "draft")
    .maybeSingle();
  if (draft?.id) {
    await refreshDraftCartPrices(draft.id);
  }
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, currency, net_minor, vat_minor, delivery_minor, gross_minor, checkout_locked_until",
    )
    .eq("account_id", accountId)
    .eq("status", "draft")
    .maybeSingle();
  if (!order) {
    return { order: null, jobs: [] as CartJob[] };
  }
  const { data: jobs } = await supabase
    .from("jobs")
    .select(
      "id, job_no, product_id, quantity, gross_minor, net_minor, vat_minor, artwork_source, stage, files_status, config",
    )
    .eq("order_id", order.id)
    .order("job_no");

  const cartJobs: CartJob[] = [];
  for (const job of jobs ?? []) {
    const { data: proofs } = await supabase
      .from("proofs")
      .select("id, version, status, snapshot, snapshot_hash")
      .eq("job_id", job.id);
    const current = latestProof(proofs ?? []);
    const hashOk = Boolean(
      current && hashesMatch(current.snapshot_hash, current.snapshot),
    );
    const { data: assets } = await supabase
      .from("assets")
      .select("id")
      .eq("job_id", job.id)
      .eq("kind", "artwork")
      .limit(1);
    const pay = canPayForJob({
      artworkSource: job.artwork_source,
      latestProof: current
        ? { status: current.status, snapshotHash: current.snapshot_hash }
        : null,
      snapshotHashMatches: hashOk,
      hasUpload: Boolean(assets && assets.length > 0),
    });
    const { data: product } = await supabase
      .from("products")
      .select("name, slug")
      .eq("id", job.product_id)
      .maybeSingle();
    cartJobs.push({
      id: job.id,
      jobNo: job.job_no,
      productName: product?.name ?? "Print job",
      productSlug: product?.slug ?? "",
      quantity: job.quantity,
      grossMinor: job.gross_minor,
      artworkSource: job.artwork_source,
      stage: job.stage,
      filesStatus: job.files_status,
      proofId: current?.id ?? null,
      proofVersion: current?.version ?? null,
      proofStatus: current?.status ?? null,
      canPay: pay.ok,
      payBlock: pay.ok ? null : pay.message,
    });
  }

  return { order, jobs: cartJobs };
}

export type CartJob = {
  id: string;
  jobNo: number;
  productName: string;
  productSlug: string;
  quantity: number;
  grossMinor: number;
  artworkSource: "designer" | "upload";
  stage: string;
  filesStatus: string;
  proofId: string | null;
  proofVersion: number | null;
  proofStatus: string | null;
  canPay: boolean;
  payBlock: string | null;
};
