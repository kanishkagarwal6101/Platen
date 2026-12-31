import { notFound } from "next/navigation";
import { z } from "zod";
import { ProofReview } from "@/components/proofs/proof-review";
import { ShellHeader } from "@/components/ui/shell-header";
import { ConfigMissing } from "@/components/ui/config-missing";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";
import { createServiceSupabase } from "@/server/supabase/admin-client";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export default async function ProofPage({
  params,
}: {
  params: Promise<{ proofId: string }>;
}) {
  if (!getSupabasePublicConfig()) {
    return (
      <>
        <ShellHeader />
        <ConfigMissing area="proof review" />
      </>
    );
  }
  await requireUser();
  const { proofId } = await params;
  const parsed = idSchema.safeParse(proofId);
  if (!parsed.success) {
    notFound();
  }

  const supabase = await createUserSupabase();
  const { data: proof } = await supabase
    .from("proofs")
    .select("id, job_id, version, snapshot, snapshot_hash, preview_paths, status")
    .eq("id", parsed.data)
    .maybeSingle();
  if (!proof) {
    notFound();
  }

  const snapshot =
    proof.snapshot && typeof proof.snapshot === "object"
      ? (proof.snapshot as Record<string, unknown>)
      : {};
  const config =
    snapshot.config && typeof snapshot.config === "object"
      ? (snapshot.config as Record<string, unknown>)
      : {};
  const print =
    snapshot.print && typeof snapshot.print === "object"
      ? (snapshot.print as Record<string, unknown>)
      : {};
  const previewPaths =
    proof.preview_paths && typeof proof.preview_paths === "object"
      ? (proof.preview_paths as Record<string, unknown>)
      : {};
  const pngPath = typeof previewPaths.png === "string" ? previewPaths.png : null;
  const contactPath =
    typeof previewPaths.contactSheet === "string" ? previewPaths.contactSheet : null;
  let previewUrl: string | null = null;
  let contactSheetUrl: string | null = null;
  if (pngPath) {
    const signed = await createServiceSupabase()
      .storage.from("proofs")
      .createSignedUrl(pngPath, 300);
    previewUrl = signed.data?.signedUrl ?? null;
  }
  if (contactPath) {
    const signed = await createServiceSupabase()
      .storage.from("proofs")
      .createSignedUrl(contactPath, 300);
    contactSheetUrl = signed.data?.signedUrl ?? null;
  }
  const csvRows = Array.isArray(snapshot.csvRows) ? snapshot.csvRows : null;

  return (
    <>
      <ShellHeader />
      <ProofReview
        key={proof.id}
        proofId={proof.id}
        version={proof.version}
        status={proof.status}
        snapshotHash={proof.snapshot_hash}
        previewUrl={previewUrl}
        widthMm={typeof config.widthMm === "number" ? config.widthMm : 0}
        heightMm={typeof config.heightMm === "number" ? config.heightMm : 0}
        mirrorNote={print.mirror === true}
        localPreview={false}
        contactSheetUrl={contactSheetUrl}
        csvRowsJson={csvRows ? JSON.stringify(csvRows) : null}
      />
    </>
  );
}
