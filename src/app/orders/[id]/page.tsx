import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { ShellHeader } from "@/components/ui/shell-header";
import { ConfigMissing } from "@/components/ui/config-missing";
import { formatMinor } from "@/core/money";
import { requireUser } from "@/server/auth/session";
import { getSupabasePublicConfig } from "@/server/env";
import { createUserSupabase } from "@/server/supabase/user-client";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!getSupabasePublicConfig()) {
    return (
      <>
        <ShellHeader />
        <ConfigMissing area="orders" />
      </>
    );
  }
  await requireUser();
  const { id } = await params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    notFound();
  }
  const supabase = await createUserSupabase();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, currency, gross_minor, paid_at",
    )
    .eq("id", parsed.data)
    .maybeSingle();
  if (!order) {
    notFound();
  }
  const { data: jobs } = await supabase
    .from("jobs")
    .select("id, job_no, stage, files_status, quantity")
    .eq("order_id", order.id)
    .order("job_no");

  return (
    <>
      <ShellHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
        <h1 className="text-3xl text-ink">Order {order.order_number}</h1>
        <p className="text-muted">
          {order.status} · {formatMinor(order.gross_minor, order.currency)}
        </p>
        <ul className="flex flex-col gap-3">
          {(jobs ?? []).map((job) => (
            <li key={job.id} className="border border-ink/15 bg-surface p-4">
              <p>
                J{job.job_no} · {job.stage} · files {job.files_status}
              </p>
              <p className="text-sm text-muted">Quantity {job.quantity}</p>
            </li>
          ))}
        </ul>
        {order.status === "paid" ? (
          <Link href={`/api/v1/orders/${order.id}/invoice`} className="text-accent">
            Invoice
          </Link>
        ) : null}
      </main>
    </>
  );
}
