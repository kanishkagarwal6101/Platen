import "server-only";

import { isJobStage } from "@/core/pipeline/stages";
import { throwIfDbUnavailable } from "@/server/http/db-error";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export async function loadAdminJobDetail(jobId: string) {
  const supabase = createServiceSupabase();
  const jobQuery = await supabase
    .from("jobs")
    .select(
      "id, order_id, job_no, product_id, config, quantity, price_snapshot, net_minor, vat_minor, gross_minor, artwork_source, working_design, stage, files_status, needs_staff_check, due_date, archived_at, created_at",
    )
    .eq("id", jobId)
    .maybeSingle();
  throwIfDbUnavailable(jobQuery.error);
  if (!jobQuery.data || !isJobStage(jobQuery.data.stage)) {
    return null;
  }
  const job = jobQuery.data;

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, currency, net_minor, vat_minor, gross_minor, billing, delivery, paid_at, placed_by, account_id",
    )
    .eq("id", job.order_id)
    .maybeSingle();
  const { data: product } = await supabase
    .from("products")
    .select("id, name, slug, config")
    .eq("id", job.product_id)
    .maybeSingle();
  const { data: profile } = order
    ? await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .eq("id", order.placed_by)
        .maybeSingle()
    : { data: null };
  const email = order
    ? (await supabase.auth.admin.getUserById(order.placed_by)).data.user?.email ?? null
    : null;
  const { data: payments } = await supabase
    .from("payments")
    .select("id, provider, amount_minor, currency, status, created_at")
    .eq("order_id", job.order_id);
  const { data: proofs } = await supabase
    .from("proofs")
    .select("id, version, status, snapshot_hash, note, created_at, created_by, preview_paths")
    .eq("job_id", job.id)
    .order("version", { ascending: true });
  const proofViews = [];
  for (const proof of proofs ?? []) {
    const { data: decisions } = await supabase
      .from("proof_decisions")
      .select("id, decision, decided_by, decided_at, comment, snapshot_hash")
      .eq("proof_id", proof.id)
      .order("decided_at");
    proofViews.push({ ...proof, decisions: decisions ?? [] });
  }
  // PRD §8: the log has to say who approved which version, not only when.
  const deciderIds = [
    ...new Set(proofViews.flatMap((proof) => proof.decisions.map((row) => row.decided_by))),
  ];
  const { data: deciders } =
    deciderIds.length > 0
      ? await supabase.from("profiles").select("id, full_name").in("id", deciderIds)
      : { data: [] };
  const deciderNames = new Map((deciders ?? []).map((row) => [row.id, row.full_name]));
  const { data: events } = await supabase
    .from("job_events")
    .select("id, actor_id, type, from_stage, to_stage, note, created_at")
    .eq("job_id", job.id)
    .order("created_at", { ascending: true });
  const { data: assets } = await supabase
    .from("assets")
    .select("id, kind, mime, bytes, path")
    .eq("job_id", job.id);

  const signedAssets = [];
  for (const asset of assets ?? []) {
    const signed = await supabase.storage.from("artwork").createSignedUrl(asset.path, 300);
    signedAssets.push({
      id: asset.id,
      kind: asset.kind,
      mime: asset.mime,
      bytes: asset.bytes,
      url: signed.data?.signedUrl ?? null,
    });
  }

  return {
    job,
    order,
    product,
    customer: {
      name: profile?.full_name ?? "Customer",
      phone: profile?.phone ?? null,
      email,
    },
    payments: payments ?? [],
    proofs: proofViews.map((proof) => ({
      ...proof,
      decisions: proof.decisions.map((row) => ({
        ...row,
        decidedByName: deciderNames.get(row.decided_by) || "Unnamed account",
      })),
    })),
    events: events ?? [],
    assets: signedAssets,
  };
}
