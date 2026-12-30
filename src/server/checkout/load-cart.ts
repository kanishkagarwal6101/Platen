import "server-only";

import { canPayForJob } from "@/core/pipeline/checkout-gate";
import { PROOF_STATUSES, type ArtworkSource, type ProofStatus } from "@/core/pipeline/stages";
import { latestProof } from "@/core/pipeline/unlock";
import { hashesMatch } from "@/server/proofs/hash";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";
import { refreshDraftCartPrices } from "./refresh-draft-cart";

export async function loadDraftCart(accountId: string) {
  const supabase = createServiceSupabase();
  const { data: draft } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, currency, net_minor, vat_minor, delivery_minor, gross_minor, checkout_locked_until",
    )
    .eq("account_id", accountId)
    .eq("status", "draft")
    .maybeSingle();
  if (!draft) {
    return { order: null, jobs: [] as CartJob[] };
  }
  const catalogue = await loadCatalogue();
  // Checkout still re-prices. Cart only rewrites totals when the shop currency changed (D-41).
  if (draft.currency !== catalogue.settings.currency) {
    await refreshDraftCartPrices(draft.id);
  }
  const order =
    draft.currency !== catalogue.settings.currency
      ? (
          await supabase
            .from("orders")
            .select(
              "id, order_number, status, currency, net_minor, vat_minor, delivery_minor, gross_minor, checkout_locked_until",
            )
            .eq("id", draft.id)
            .maybeSingle()
        ).data
      : draft;
  if (!order) {
    return { order: null, jobs: [] as CartJob[] };
  }
  const { data: jobs } = await supabase
    .from("jobs")
    .select(
      "id, job_no, product_id, quantity, gross_minor, net_minor, vat_minor, artwork_source, stage, files_status, config",
    )
    .eq("order_id", order.id)
    .is("archived_at", null)
    .order("job_no");

  const jobRows = jobs ?? [];
  const jobIds = jobRows.map((job) => job.id);
  const productIds = [...new Set(jobRows.map((job) => job.product_id))];

  const [proofsResult, assetsResult, productsResult] = await Promise.all([
    jobIds.length > 0
      ? supabase
          .from("proofs")
          .select("id, job_id, version, status, snapshot, snapshot_hash")
          .in("job_id", jobIds)
      : Promise.resolve({ data: [] as ProofRow[] }),
    jobIds.length > 0
      ? supabase.from("assets").select("id, job_id").eq("kind", "artwork").in("job_id", jobIds)
      : Promise.resolve({ data: [] as { id: string; job_id: string | null }[] }),
    productIds.length > 0
      ? supabase.from("products").select("id, name, slug").in("id", productIds)
      : Promise.resolve({ data: [] as { id: string; name: string; slug: string }[] }),
  ]);

  const proofsByJob = new Map<string, ProofRow[]>();
  for (const proof of proofsResult.data ?? []) {
    const list = proofsByJob.get(proof.job_id) ?? [];
    list.push(proof);
    proofsByJob.set(proof.job_id, list);
  }
  const uploadJobs = new Set(
    (assetsResult.data ?? [])
      .map((asset) => asset.job_id)
      .filter((id): id is string => typeof id === "string"),
  );
  const products = new Map(
    (productsResult.data ?? []).map((product) => [product.id, product]),
  );

  const cartJobs: CartJob[] = jobRows.map((job) => {
    const current = latestProof(proofsByJob.get(job.id) ?? []);
    const hashOk = Boolean(
      current && hashesMatch(current.snapshot_hash, current.snapshot),
    );
    const artworkSource: ArtworkSource =
      job.artwork_source === "upload" ? "upload" : "designer";
    const proofStatus = asProofStatus(current?.status);
    const pay = canPayForJob({
      artworkSource,
      latestProof:
        current && proofStatus
          ? { status: proofStatus, snapshotHash: current.snapshot_hash }
          : null,
      snapshotHashMatches: hashOk,
      hasUpload: uploadJobs.has(job.id),
    });
    const product = products.get(job.product_id);
    return {
      id: job.id,
      jobNo: job.job_no,
      productName: product?.name ?? "Print job",
      productSlug: product?.slug ?? "",
      quantity: job.quantity,
      grossMinor: job.gross_minor,
      artworkSource,
      stage: job.stage,
      filesStatus: job.files_status,
      proofId: current?.id ?? null,
      proofVersion: current?.version ?? null,
      proofStatus: current?.status ?? null,
      canPay: pay.ok,
      payBlock: pay.ok ? null : pay.message,
    };
  });

  return { order, jobs: cartJobs };
}

function asProofStatus(value: string | undefined): ProofStatus | null {
  if (!value) {
    return null;
  }
  return (PROOF_STATUSES as readonly string[]).includes(value)
    ? (value as ProofStatus)
    : null;
}

type ProofRow = {
  id: string;
  job_id: string;
  version: number;
  status: string;
  snapshot: unknown;
  snapshot_hash: string;
};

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
