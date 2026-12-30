import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";

export default async function AccountProofsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  const supabase = await createUserSupabase();
  const { data: proofs } = await supabase
    .from("proofs")
    .select("id, job_id, version, status, created_at")
    .order("created_at", { ascending: false });

  if (!proofs || proofs.length === 0) {
    return (
      <EmptyState
        title="No proofs waiting"
        body="When a proof is ready, it will show here with its version and whether it still needs a decision."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {proofs.map((proof) => (
        <li key={proof.id} className="border border-ink/15 bg-surface p-4">
          <Link href={`/proofs/${proof.id}`} className="text-ink">
            Version {proof.version} · {proof.status}
          </Link>
        </li>
      ))}
    </ul>
  );
}
