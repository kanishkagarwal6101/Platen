import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { GrantError } from "@/components/dashboard/grant-error";
import { ReorderButton } from "@/components/dashboard/reorder-button";
import { StageTracker } from "@/components/dashboard/stage-tracker";
import { formatMinor } from "@/core/money";
import { requireUser } from "@/server/auth/session";
import { loadCustomerOrders } from "@/server/dashboard/customer-data";
import { loadDashboard } from "@/server/dashboard/load-or-error";
import { getSupabasePublicConfig } from "@/server/env";

export default async function AccountOrdersPage() {
  if (!getSupabasePublicConfig()) {
    return null;
  }
  await requireUser();
  const loaded = await loadDashboard(() => loadCustomerOrders());
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const orders = loaded.data;
  if (orders.length === 0) {
    return (
      <EmptyState
        title="No orders yet"
        body="Paid orders and drafts list here with a six-step tracker for each job."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {orders.map((order) => (
        <li key={order.id} className="border border-ink/15 bg-surface p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Link href={`/orders/${order.id}`} className="text-lg text-ink">
              {order.orderNumber}
            </Link>
            <p className="text-sm text-muted">
              {order.status} · {formatMinor(order.grossMinor, order.currency)}
            </p>
          </div>
          <ul className="mt-3 grid gap-4">
            {order.jobs.map((job) => (
              <li key={job.id} className="grid gap-2">
                <p>
                  J{job.jobNo} · {job.productName} · qty {job.quantity} · files{" "}
                  {job.filesStatus}
                </p>
                <StageTracker stage={job.stage} />
                {job.canReorder ? (
                  <ReorderButton endpoint={`/api/v1/jobs/${job.id}/reorder`} />
                ) : null}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
