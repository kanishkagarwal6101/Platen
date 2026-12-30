import { requireAdmin } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AdminReportsPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section className="border border-ink/15 bg-surface p-6">
      <h2 className="text-xl text-ink">Accounting export</h2>
      <p className="mt-2 text-sm text-muted">
        CSV with Xero-shaped headers. Quantity is 1 and UnitAmount is the job net
        total. Full revenue reports land in Phase 7.
      </p>
      <form className="mt-4 flex flex-wrap gap-3" action="/api/v1/admin/export/accounting" method="get">
        <label className="text-sm">
          From
          <input className="ml-2 h-11 border border-ink/20 px-2" type="date" name="from" defaultValue="2026-01-01" />
        </label>
        <label className="text-sm">
          To
          <input className="ml-2 h-11 border border-ink/20 px-2" type="date" name="to" defaultValue={today} />
        </label>
        <button
          type="submit"
          className="inline-flex h-11 items-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
        >
          Download CSV
        </button>
      </form>
    </section>
  );
}
