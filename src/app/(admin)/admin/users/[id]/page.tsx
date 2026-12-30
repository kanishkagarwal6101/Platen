import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { GrantError } from "@/components/dashboard/grant-error";
import { UserActions } from "@/components/admin/user-actions";
import { formatMinor } from "@/core/money";
import { requireAdmin } from "@/server/auth/session";
import { loadUserDetail } from "@/server/dashboard/admin-users";
import { loadDashboard } from "@/server/dashboard/load-or-error";

const idSchema = z.string().uuid();

export default async function AdminUserDetailPage({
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
  const loaded = await loadDashboard(() => loadUserDetail(parsed.data));
  if (!loaded.ok) {
    return <GrantError message={loaded.message} />;
  }
  const detail = loaded.data;
  if (!detail) {
    notFound();
  }
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl text-ink">{detail.profile.full_name || "User"}</h2>
      <p className="text-sm text-muted">
        {detail.profile.email ?? "No email"} · {detail.profile.role} ·{" "}
        {detail.profile.status}
      </p>
      <UserActions
        userId={detail.profile.id}
        role={detail.profile.role}
        status={detail.profile.status}
      />
      <section className="border border-ink/15 bg-surface p-4">
        <h3 className="text-lg">Orders</h3>
        <ul className="mt-2 grid gap-2 text-sm">
          {detail.orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/admin?q=${encodeURIComponent(order.order_number)}`}
                className="text-accent"
              >
                {order.order_number}
              </Link>{" "}
              · {order.status} · {formatMinor(order.gross_minor, order.currency)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
