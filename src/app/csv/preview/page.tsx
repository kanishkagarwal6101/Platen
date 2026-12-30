import { ShellHeader } from "@/components/ui/shell-header";
import { LocalCsvPreview } from "@/components/csv/local-csv-preview";

export const dynamic = "force-dynamic";

export default async function CsvPreviewPage({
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
      <main id="main" tabIndex={-1}>
        <LocalCsvPreview productSlug={product} />
      </main>
    </>
  );
}
