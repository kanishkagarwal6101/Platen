import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { nextAdminStage } from "@/core/pipeline/advance";
import { staffCanReplaceArtwork } from "@/core/pipeline/artwork-edit";
import { decisionWords, proofStatusWords } from "@/core/pipeline/status-words";
import { isJobStage } from "@/core/pipeline/stages";
import { formatMinor } from "@/core/money";
import { AdminJobActions } from "@/components/admin/job-actions";
import { AdminJobFiles } from "@/components/admin/job-files";
import { ReplaceArtwork } from "@/components/admin/replace-artwork";
import { ReopenProof } from "@/components/admin/reopen-proof";
import { GrantError } from "@/components/dashboard/grant-error";
import { requireAdmin } from "@/server/auth/session";
import { loadAdminJobDetail } from "@/server/dashboard/admin-job";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { jobUnlockState } from "@/server/print/unlock-files";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export default async function AdminJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    notFound();
  }

  const loaded = await loadDashboard(() => loadAdminJobDetail(parsed.data));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const detail = loaded.data;
  if (!detail || !isJobStage(detail.job.stage)) {
    notFound();
  }
  const job = detail.job;
  const next = nextAdminStage(job.stage);
  const unlock = await jobUnlockState(job.id);
  let blocked: string | null = null;
  if (next === "production") {
    if (job.files_status !== "ready") {
      blocked = unlock.unlocked ? "Print files are not ready yet." : unlock.reason;
    }
  }
  if (next === "proof") {
    blocked = "Issue a proof version to move this job to proof.";
  }

  const config =
    job.config && typeof job.config === "object"
      ? (job.config as Record<string, unknown>)
      : {};

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl text-ink">
        {detail.order?.order_number ?? "Order"} · Job J{job.job_no}
      </h2>
      <p className="text-sm text-muted">
        Stage {job.stage} · files {job.files_status} · {job.artwork_source}
        {job.needs_staff_check ? " · staff check needed" : ""}
      </p>

      <section className="glass p-5 sm:p-6">
        <h3 className="text-lg">Customer and payment</h3>
        <p className="mt-2 text-sm">
          {detail.customer.name}
          {detail.customer.email ? ` · ${detail.customer.email}` : ""}
          {detail.customer.phone ? ` · ${detail.customer.phone}` : ""}
        </p>
        <p className="text-sm text-muted">
          Order {detail.order?.status ?? "—"}
          {detail.order
            ? ` · ${formatMinor(detail.order.gross_minor, detail.order.currency)}`
            : ""}
        </p>
        <ul className="mt-2 grid gap-1 text-sm">
          {detail.payments.map((payment) => (
            <li key={payment.id}>
              {payment.provider} · {payment.status} ·{" "}
              {formatMinor(payment.amount_minor, payment.currency)}
            </li>
          ))}
        </ul>
      </section>

      <section className="glass p-5 sm:p-6">
        <h3 className="text-lg">Configuration</h3>
        <p className="mt-2 text-sm">
          {detail.product?.name ?? "Product"} · {String(config.widthMm ?? "—")} ×{" "}
          {String(config.heightMm ?? "—")} mm · qty {job.quantity}
        </p>
        {job.artwork_source === "designer" ? (
          <Link href={`/design/${job.id}`} className="mt-2 inline-block text-accent">
            Open artwork
          </Link>
        ) : null}
      </section>

      <section className="glass p-5 sm:p-6">
        <h3 className="text-lg">Artwork and CSV</h3>
        {detail.assets.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No uploaded files on this job.</p>
        ) : (
          <ul className="mt-2 grid gap-1 text-sm">
            {detail.assets.map((asset) => (
              <li key={asset.id}>
                {asset.url ? (
                  <a href={asset.url} className="text-accent">
                    {asset.kind} · {asset.mime}
                  </a>
                ) : (
                  `${asset.kind} unavailable`
                )}
              </li>
            ))}
          </ul>
        )}
        {staffCanReplaceArtwork(job.stage) ? <ReplaceArtwork jobId={job.id} /> : null}
      </section>

      <section className="glass p-5 sm:p-6">
        <h3 className="text-lg">Proof versions</h3>
        <ul className="mt-2 grid gap-3">
          {detail.proofs.map((proof) => (
            <li key={proof.id} className="text-sm">
              <Link href={`/proofs/${proof.id}`} className="text-accent">
                v{proof.version} · {proofStatusWords(proof.status)}
              </Link>
              <ul className="mt-1 text-muted">
                {proof.decisions.map((decision) => (
                  <li key={decision.id}>
                    {decisionWords(decision.decision)} by{" "}
                    {decision.decidedByName} on{" "}
                    {decision.decided_at.slice(0, 16).replace("T", " ")} UTC
                    {decision.comment ? ` · ${decision.comment}` : ""}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <AdminJobActions jobId={job.id} nextStage={next} blockedReason={blocked} />
      {job.stage !== "production" && job.stage !== "completed" ? (
        <ReopenProof jobId={job.id} />
      ) : null}
      <AdminJobFiles jobId={job.id} />

      <section className="glass p-5 sm:p-6">
        <h3 className="text-lg">Event timeline</h3>
        <ol className="mt-2 grid gap-2 text-sm">
          {detail.events.map((event) => (
            <li key={event.id}>
              {event.created_at.slice(0, 19).replace("T", " ")} · {event.type}
              {event.from_stage || event.to_stage
                ? ` · ${event.from_stage ?? "—"} → ${event.to_stage ?? "—"}`
                : ""}
              {event.note ? ` · ${event.note}` : ""}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
