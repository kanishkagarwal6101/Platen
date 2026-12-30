import { ShellHeader } from "@/components/ui/shell-header";
import { LocalProofPreview } from "@/components/proofs/local-proof-preview";

export const dynamic = "force-dynamic";

export default async function ProofPreviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const product =
    typeof query.product === "string" ? query.product : "race-event-numbers";
  return (
    <>
      <ShellHeader />
      <LocalProofPreview productSlug={product} />
    </>
  );
}
