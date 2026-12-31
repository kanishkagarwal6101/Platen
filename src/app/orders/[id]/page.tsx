import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { ShellHeader } from "@/components/ui/shell-header";
import { ConfigMissing } from "@/components/ui/config-missing";
import { InvoiceDownload } from "@/components/dashboard/invoice-download";
import { ReorderButton } from "@/components/dashboard/reorder-button";
import { StageTracker } from "@/components/dashboard/stage-tracker";
import { formatMinor } from "@/core/money";
import { isJobStage } from "@/core/pipeline/stages";
import { latestProof } from "@/core/pipeline/unlock";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!getSupabasePublicConfig()) {
    return (
      <>
        <ShellHeader />
        <ConfigMissing area="orders" />
      </>
    );
  }
  await requireUser();
  const { id } = await params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    notFound();
  }
  const supabase = await createUserSupabase();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, status, currency, gross_minor, paid_at")
    .eq("id", parsed.data)
    .maybeSingle();
  if (!order) {
    notFound();
  }
  const { data: jobs } = await supabase
    .from("jobs")
    .select("id, job_no, stage, files_status, quantity, artwork_source")
    .eq("order_id", order.id)
    .is("archived_at", null)
    .order("job_no");

  const jobViews = [];
  for (const job of jobs ?? []) {
    const { data: proofs } = await supabase
      .from("proofs")
      .select("id, version, status, preview_paths")
      .eq("job_id", job.id);
    const current = latestProof(proofs ?? []);
    const { data: assets } = await supabase
      .from("assets")
      .select("id, kind, path, mime")
      .eq("job_id", job.id);
    const files = [];
    for (const asset of assets ?? []) {
      if (asset.kind !== "artwork" && asset.kind !== "csv" && asset.kind !== "logo") {
        continue;
      }
      const signed = await supabase.storage.from("artwork").createSignedUrl(asset.path, 300);
      files.push({
        id: asset.id,
        kind: asset.kind,
        url: signed.data?.signedUrl ?? null,
      });
    }
    let proofUrl: string | null = null;
    const paths =
      current && proofs
        ? proofs.find((proof) => proof.id === current.id)?.preview_paths
        : null;
    const preview =
      paths && typeof paths === "object" ? (paths as Record<string, unknown>) : {};
    if (typeof preview.png === "string") {
      const service = createServiceSupabase();
      const signed = await service.storage.from("proofs").createSignedUrl(preview.png, 300);
      proofUrl = signed.data?.signedUrl ?? null;
    }
    jobViews.push({ job, current, files, proofUrl });
  }

  return (
    <>
      <ShellHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pb-24 pt-12"
      >
        <h1 className="text-5xl text-ink">Order {order.order_number}</h1>
        <p className="text-muted">
          {order.status} · {formatMinor(order.gross_minor, order.currency)}
        </p>
        <ul className="flex flex-col gap-4">
          {jobViews.map(({ job, current, files, proofUrl }) =>
            isJobStage(job.stage) ? (
              <li key={job.id} className="glass p-5 sm:p-6">
                <p>
                  Job {job.job_no}
                </p>
                <p className="text-sm text-muted">Quantity {job.quantity}</p>
                <div className="mt-5">
                  <StageTracker stage={job.stage} />
                </div>
                <p className="mt-3 text-sm text-muted">
                  You can download the approved proof, your uploads, and the invoice.
                  Print files stay with the shop.
                </p>
                {proofUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={proofUrl}
                    alt={`Proof for job ${job.job_no}`}
                    className="mt-4 max-h-72 rounded-2xl object-contain"
                  />
                ) : null}
                {current ? (
                  <Link href={`/proofs/${current.id}`} className="mt-2 inline-block text-accent">
                    Open proof, version {current.version}
                  </Link>
                ) : null}
                <ul className="mt-2 grid gap-1 text-sm">
                  {files.map((file) => (
                    <li key={file.id}>
                      {file.url ? (
                        <a href={file.url} className="text-accent">
                          Download {file.kind}
                        </a>
                      ) : (
                        `${file.kind} unavailable`
                      )}
                    </li>
                  ))}
                </ul>
                {current?.status === "approved" && order.status === "paid" ? (
                  <div className="mt-3">
                    <ReorderButton endpoint={`/api/v1/jobs/${job.id}/reorder`} />
                  </div>
                ) : null}
              </li>
            ) : null,
          )}
        </ul>
        {order.status === "paid" ? <InvoiceDownload orderId={order.id} /> : null}
      </main>
    </>
  );
}
