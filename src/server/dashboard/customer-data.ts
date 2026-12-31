import "server-only";

import { parseProductConfig } from "@/core/catalogue/product-config";
import { parseDesign } from "@/core/layout/design";
import { isJobStage, type JobStage } from "@/core/pipeline/stages";
import { latestProof } from "@/core/pipeline/unlock";
import { scoreDesign } from "@/core/preflight/score-design";
import { loadDesignAssetMeta } from "@/server/assets/stored-artwork";
import { loadAllGlyphFonts } from "@/server/fonts";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { createUserSupabase } from "@/server/supabase/user-client";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export type CustomerJobSummary = {
  id: string;
  jobNo: number;
  stage: JobStage;
  filesStatus: string;
  quantity: number;
  artworkSource: string;
  productName: string;
  grossMinor: number;
  canReorder: boolean;
};

export type CustomerOrderSummary = {
  id: string;
  orderNumber: string;
  status: string;
  currency: string;
  grossMinor: number;
  paidAt: string | null;
  createdAt: string;
  jobs: CustomerJobSummary[];
};

export async function loadCustomerOrders(): Promise<CustomerOrderSummary[]> {
  const supabase = await createUserSupabase();
  const ordersQuery = await supabase
    .from("orders")
    .select("id, order_number, status, currency, gross_minor, paid_at, created_at")
    .order("created_at", { ascending: false });
  throwIfDbUnavailable(ordersQuery.error);
  if (ordersQuery.error) {
    throw new Error("Could not load orders.");
  }

  const orders = ordersQuery.data ?? [];
  const result: CustomerOrderSummary[] = [];
  for (const order of orders) {
    const jobsQuery = await supabase
      .from("jobs")
      .select(
        "id, job_no, stage, files_status, quantity, artwork_source, gross_minor, product_id",
      )
      .eq("order_id", order.id)
      .is("archived_at", null)
      .order("job_no");
    throwIfDbUnavailable(jobsQuery.error);
    const jobs: CustomerJobSummary[] = [];
    for (const job of jobsQuery.data ?? []) {
      if (!isJobStage(job.stage)) {
        continue;
      }
      const { data: product } = await supabase
        .from("products")
        .select("name")
        .eq("id", job.product_id)
        .maybeSingle();
      const { data: proofs } = await supabase
        .from("proofs")
        .select("id, version, status")
        .eq("job_id", job.id);
      const current = latestProof(proofs ?? []);
      jobs.push({
        id: job.id,
        jobNo: job.job_no,
        stage: job.stage,
        filesStatus: job.files_status,
        quantity: job.quantity,
        artworkSource: job.artwork_source,
        productName: product?.name ?? "Print job",
        grossMinor: job.gross_minor,
        canReorder: current?.status === "approved" && order.status === "paid",
      });
    }
    result.push({
      id: order.id,
      orderNumber: order.order_number,
      status: order.status,
      currency: order.currency,
      grossMinor: order.gross_minor,
      paidAt: order.paid_at,
      createdAt: order.created_at,
      jobs,
    });
  }
  return result;
}

export async function loadCustomerHome() {
  const supabase = await createUserSupabase();
  const proofsQuery = await supabase
    .from("proofs")
    .select("id, job_id, version, status, created_at, jobs!proofs_job_id_fkey!inner(archived_at)")
    .eq("status", "pending")
    // Removing a cart item archives its job (D-46), so its proof needs no decision.
    .is("jobs.archived_at", null)
    .order("created_at", { ascending: false });
  throwIfDbUnavailable(proofsQuery.error);

  const jobsQuery = await supabase
    .from("jobs")
    .select("id, order_id, job_no, stage, files_status, created_at")
    .neq("stage", "completed")
    .neq("stage", "quote")
    .order("created_at", { ascending: false })
    .limit(12);
  throwIfDbUnavailable(jobsQuery.error);

  return {
    pendingProofs: proofsQuery.data ?? [],
    jobsInProgress: (jobsQuery.data ?? []).filter((job) => isJobStage(job.stage)),
  };
}

export type SavedDesignView = {
  id: string;
  name: string;
  productId: string;
  productName: string;
  productSlug: string;
  widthMm: number;
  heightMm: number;
  materialName: string;
  optionLabels: string[];
  quantity: number;
  score: number;
  reasons: { code: string; message: string; points: number }[];
  thumbnailUrl: string | null;
  sourceProofId: string | null;
  createdAt: string;
};

export async function loadSavedDesigns(): Promise<SavedDesignView[]> {
  const supabase = await createUserSupabase();
  const designsQuery = await supabase
    .from("saved_designs")
    .select(
      "id, account_id, name, product_id, config, design, readiness_score, source_proof_id, thumbnail_path, created_at",
    )
    .order("created_at", { ascending: false });
  throwIfDbUnavailable(designsQuery.error);

  const views: SavedDesignView[] = [];
  for (const row of designsQuery.data ?? []) {
    const { data: product } = await supabase
      .from("products")
      .select("id, name, slug, config")
      .eq("id", row.product_id)
      .maybeSingle();
    const configRecord =
      row.config && typeof row.config === "object"
        ? (row.config as Record<string, unknown>)
        : {};
    const widthMm = typeof configRecord.widthMm === "number" ? configRecord.widthMm : 0;
    const heightMm = typeof configRecord.heightMm === "number" ? configRecord.heightMm : 0;
    const quantity = typeof configRecord.quantity === "number" ? configRecord.quantity : 1;
    const materialId =
      typeof configRecord.materialId === "string" ? configRecord.materialId : "";
    const optionIds = Array.isArray(configRecord.optionIds)
      ? configRecord.optionIds.filter((id): id is string => typeof id === "string")
      : [];

    let materialName = "—";
    if (materialId) {
      const { data: material } = await supabase
        .from("materials")
        .select("name")
        .eq("id", materialId)
        .maybeSingle();
      materialName = material?.name ?? "—";
    }
    const optionLabels: string[] = [];
    for (const optionId of optionIds) {
      const { data: option } = await supabase
        .from("product_options")
        .select("label")
        .eq("id", optionId)
        .maybeSingle();
      if (option?.label) {
        optionLabels.push(option.label);
      }
    }

    let score = row.readiness_score ?? 0;
    let reasons: { code: string; message: string; points: number }[] = [];
    try {
      const design = parseDesign(row.design);
      const productConfig = product ? parseProductConfig(product.config) : null;
      if (productConfig) {
        const scored = scoreDesign({
          design,
          fonts: loadAllGlyphFonts(),
          assets: await loadDesignAssetMeta(row.account_id, design),
          rules: {
            safeMm: productConfig.print.safeMm,
            keepouts: productConfig.print.keepouts,
            dpi: productConfig.print.dpi,
          },
        });
        score = scored.score;
        reasons = [...scored.blockers, ...scored.deductions].map((item) => ({
          code: item.code,
          message: item.message,
          points: item.points,
        }));
      }
    } catch {
      reasons = [{ code: "INVALID_DESIGN", message: "This saved design could not be scored.", points: 100 }];
      score = 0;
    }

    let thumbnailUrl: string | null = null;
    if (row.thumbnail_path) {
      const service = createServiceSupabase();
      const signed = await service.storage
        .from("proofs")
        .createSignedUrl(row.thumbnail_path, 300);
      thumbnailUrl = signed.data?.signedUrl ?? null;
    } else if (row.source_proof_id) {
      const { data: proof } = await supabase
        .from("proofs")
        .select("preview_paths")
        .eq("id", row.source_proof_id)
        .maybeSingle();
      const paths =
        proof?.preview_paths && typeof proof.preview_paths === "object"
          ? (proof.preview_paths as Record<string, unknown>)
          : {};
      if (typeof paths.png === "string") {
        const service = createServiceSupabase();
        const signed = await service.storage.from("proofs").createSignedUrl(paths.png, 300);
        thumbnailUrl = signed.data?.signedUrl ?? null;
      }
    }

    views.push({
      id: row.id,
      name: row.name,
      productId: row.product_id,
      productName: product?.name ?? "Print job",
      productSlug: product?.slug ?? "",
      widthMm,
      heightMm,
      materialName,
      optionLabels,
      quantity,
      score,
      reasons,
      thumbnailUrl,
      sourceProofId: row.source_proof_id,
      createdAt: row.created_at,
    });
  }
  return views;
}

/** The untyped client describes a to-one join as a list, so accept either form. */
function isArchived(job: unknown): boolean {
  const row: unknown = Array.isArray(job) ? job[0] : job;
  return (
    typeof row === "object" && row !== null && "archived_at" in row && row.archived_at !== null
  );
}

export async function loadCustomerProofs() {
  const supabase = await createUserSupabase();
  const proofsQuery = await supabase
    .from("proofs")
    .select("id, job_id, version, status, created_at, created_by, jobs!proofs_job_id_fkey(archived_at)")
    .order("created_at", { ascending: false });
  throwIfDbUnavailable(proofsQuery.error);

  // A removed cart item's proof is no longer waiting for anyone (D-46).
  const proofs = (proofsQuery.data ?? []).filter(
    (proof) => proof.status !== "pending" || !isArchived(proof.jobs),
  );
  const pending = proofs.filter((proof) => proof.status === "pending");
  const history = proofs.filter((proof) => proof.status !== "pending");

  const withDecisions = [];
  for (const proof of proofs) {
    const { data: decisions } = await supabase
      .from("proof_decisions")
      .select("id, decision, decided_by, decided_at, comment")
      .eq("proof_id", proof.id)
      .order("decided_at", { ascending: true });
    const named = [];
    for (const decision of decisions ?? []) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", decision.decided_by)
        .maybeSingle();
      named.push({
        ...decision,
        decidedByName: profile?.full_name || "Account member",
      });
    }
    withDecisions.push({ ...proof, decisions: named });
  }

  return {
    pending: withDecisions.filter((proof) => proof.status === "pending"),
    history: withDecisions.filter((proof) => proof.status !== "pending"),
    pendingCount: pending.length,
    historyCount: history.length,
  };
}

export async function loadCustomerInvoices() {
  const supabase = await createUserSupabase();
  const ordersQuery = await supabase
    .from("orders")
    .select("id, order_number, currency, gross_minor, paid_at, status")
    .eq("status", "paid")
    .order("paid_at", { ascending: false });
  throwIfDbUnavailable(ordersQuery.error);

  const invoices = [];
  for (const order of ordersQuery.data ?? []) {
    const { data: invoice } = await supabase
      .from("invoices")
      .select("id, invoice_number, issued_at")
      .eq("order_id", order.id)
      .maybeSingle();
    invoices.push({
      orderId: order.id,
      orderNumber: order.order_number,
      currency: order.currency,
      grossMinor: order.gross_minor,
      paidAt: order.paid_at,
      invoiceNumber: invoice?.invoice_number ?? null,
      issuedAt: invoice?.issued_at ?? null,
    });
  }
  return invoices;
}

export async function loadCustomerProfile(userId: string) {
  const supabase = await createUserSupabase();
  const profileQuery = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, status, created_at")
    .eq("id", userId)
    .maybeSingle();
  throwIfDbUnavailable(profileQuery.error);

  const membership = await supabase
    .from("account_members")
    .select("account_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  throwIfDbUnavailable(membership.error);

  let account: {
    id: string;
    name: string;
    billing_address: unknown;
    vat_number: string | null;
  } | null = null;
  if (membership.data?.account_id) {
    const accountQuery = await supabase
      .from("accounts")
      .select("id, name, billing_address, vat_number")
      .eq("id", membership.data.account_id)
      .maybeSingle();
    throwIfDbUnavailable(accountQuery.error);
    account = accountQuery.data;
  }

  return { profile: profileQuery.data, account };
}
