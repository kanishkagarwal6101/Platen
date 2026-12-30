import { GrantError } from "@/components/dashboard/grant-error";
import { formatMinor } from "@/core/money";
import { requireAdmin } from "@/server/auth/session";
import { loadAdminReport } from "@/server/dashboard/reports";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";
import { loadCatalogue } from "@/server/catalogue/load-catalogue";

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireAdmin();
  const params = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const from = typeof params.from === "string" ? params.from : "2026-01-01";
  const to = typeof params.to === "string" ? params.to : today;
  const catalogue = await loadCatalogue();
  const loaded = await loadDashboard(() => loadAdminReport(from, to));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const report = loaded.data;
  return (
    <div className="flex flex-col gap-4">
      <section className="border border-ink/15 bg-surface p-6">
        <h2 className="text-xl text-ink">Paid orders</h2>
        <form className="mt-4 flex flex-wrap gap-3" method="get">
          <label className="text-sm">
            From
            <input className="ml-2 h-11 border border-ink/20 px-2" type="date" name="from" defaultValue={from} />
          </label>
          <label className="text-sm">
            To
            <input className="ml-2 h-11 border border-ink/20 px-2" type="date" name="to" defaultValue={to} />
          </label>
          <button
            type="submit"
            className="inline-flex h-11 items-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
          >
            Run report
          </button>
        </form>
        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Orders</dt>
            <dd>{report.orderCount}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Jobs</dt>
            <dd>{report.jobCount}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Net</dt>
            <dd>{formatMinor(report.netMinor, catalogue.settings.currency)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Gross</dt>
            <dd>{formatMinor(report.grossMinor, catalogue.settings.currency)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Completed jobs</dt>
            <dd>{report.completedJobs}</dd>
          </div>
        </dl>
      </section>

      <section className="border border-ink/15 bg-surface p-6">
        <h2 className="text-xl text-ink">By product family</h2>
        <ul className="mt-3 grid gap-2 text-sm">
          {report.families.map((family) => (
            <li key={family.divisionName}>
              {family.divisionName}: {family.orders} orders · {family.jobs} jobs · net{" "}
              {formatMinor(family.netMinor, catalogue.settings.currency)} · gross{" "}
              {formatMinor(family.grossMinor, catalogue.settings.currency)} ·{" "}
              {family.completed} completed
            </li>
          ))}
        </ul>
      </section>

      <section className="border border-ink/15 bg-surface p-6">
        <h2 className="text-xl text-ink">Average days per stage</h2>
        <ul className="mt-3 grid gap-2 text-sm">
          {report.averageDaysPerStage.map((row) => (
            <li key={row.stage}>
              {row.stage}: {row.averageDays.toFixed(1)} days ({row.samples} samples)
            </li>
          ))}
        </ul>
      </section>

      <section className="border border-ink/15 bg-surface p-6">
        <h2 className="text-xl text-ink">Accounting export</h2>
        <p className="mt-2 text-sm text-muted">
          CSV with Xero-shaped headers. Quantity is 1 and UnitAmount is the job net
          total.
        </p>
        <form
          className="mt-4 flex flex-wrap gap-3"
          action="/api/v1/admin/export/accounting"
          method="get"
        >
          <input type="hidden" name="from" value={from} />
          <input type="hidden" name="to" value={to} />
          <button
            type="submit"
            className="inline-flex h-11 items-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
          >
            Download CSV
          </button>
        </form>
      </section>
    </div>
  );
}
