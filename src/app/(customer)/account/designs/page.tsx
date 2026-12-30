import { EmptyState } from "@/components/ui/empty-state";
import { DesignActions } from "@/components/dashboard/design-actions";
import { GrantError } from "@/components/dashboard/grant-error";
import { requireUser } from "@/server/auth/session";
import { loadSavedDesigns } from "@/server/dashboard/customer-data";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountDesignsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  const loaded = await loadDashboard(() => loadSavedDesigns());
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const designs = loaded.data;
  if (designs.length === 0) {
    return (
      <EmptyState
        title="No saved designs"
        body="Approving a proof saves the artwork here, with its configuration and print-readiness score."
      />
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {designs.map((design) => (
        <li key={design.id} className="border border-ink/15 bg-surface p-4">
          {design.thumbnailUrl ? (
            // Signed proof URLs expire; next/image is a poor fit for private buckets.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={design.thumbnailUrl}
              alt=""
              className="mb-3 h-40 w-full border border-ink/10 object-contain"
            />
          ) : (
            <div className="mb-3 flex h-40 items-center justify-center border border-ink/10 text-sm text-muted">
              No thumbnail
            </div>
          )}
          <h2 className="text-lg text-ink">{design.name}</h2>
          <p className="text-sm text-muted">
            {design.productName} · {design.widthMm} × {design.heightMm} mm ·{" "}
            {design.materialName}
            {design.optionLabels.length > 0
              ? ` · ${design.optionLabels.join(", ")}`
              : ""}
          </p>
          <p className="mt-2 text-sm">Print-readiness score {design.score} / 100</p>
          {design.reasons.length > 0 ? (
            <ul className="mt-2 grid gap-1 text-sm text-muted">
              {design.reasons.map((reason) => (
                <li key={`${reason.code}-${reason.message}`}>
                  −{reason.points}: {reason.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ok">No deductions.</p>
          )}
          <DesignActions designId={design.id} name={design.name} />
        </li>
      ))}
    </ul>
  );
}
