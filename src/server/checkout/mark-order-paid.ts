import "server-only";

import { stagesAfterPayment } from "@/core/pipeline/advance";
import { latestProof } from "@/core/pipeline/unlock";
import { hashesMatch } from "@/server/proofs/hash";
import { advanceJobThrough } from "@/server/pipeline/advance-job";
import { PipelineError } from "@/server/pipeline/errors";
import { issueInvoice } from "@/server/invoices/issue-invoice";
import { unlockJobFiles } from "@/server/print/unlock-files";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { adminNotifyAddress, queueEmail } from "@/server/email/notify";

export type MarkPaidInput = {
  providerOrderId: string;
  providerPaymentId: string;
  amountMinor: number;
  currency: string;
};

/**
 * Runs once however many times checkout verify and the webhook call it.
 * Amount and currency must match the stored order total.
 */
export async function markOrderPaid(input: MarkPaidInput): Promise<{
  orderId: string;
  alreadyPaid: boolean;
}> {
  const supabase = createServiceSupabase();
  const { data: payment } = await supabase
    .from("payments")
    .select("id, order_id, amount_minor, currency, status, provider_payment_id")
    .eq("provider_order_id", input.providerOrderId)
    .maybeSingle();
  if (!payment) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  const { data: order } = await supabase
    .from("orders")
    .select("id, status, gross_minor, currency, placed_by, order_number, account_id")
    .eq("id", payment.order_id)
    .maybeSingle();
  if (!order) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }

  if (
    input.amountMinor !== order.gross_minor ||
    input.currency !== order.currency ||
    input.amountMinor !== payment.amount_minor
  ) {
    throw new PipelineError(
      409,
      "AMOUNT_MISMATCH",
      "Paid amount or currency does not match the order.",
    );
  }

  if (order.status === "paid") {
    return { orderId: order.id, alreadyPaid: true };
  }

  const paidAt = new Date().toISOString();
  const { data: locked } = await supabase
    .from("orders")
    .update({
      status: "paid",
      paid_at: paidAt,
      checkout_locked_until: null,
    })
    .eq("id", order.id)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();

  if (!locked) {
    const again = await supabase
      .from("orders")
      .select("status")
      .eq("id", order.id)
      .maybeSingle();
    if (again.data?.status === "paid") {
      return { orderId: order.id, alreadyPaid: true };
    }
    throw new PipelineError(409, "ORDER_LOCKED", "The order could not be marked paid.");
  }

  await supabase
    .from("payments")
    .update({
      status: "paid",
      provider_payment_id: input.providerPaymentId,
    })
    .eq("id", payment.id);

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id, stage")
    .eq("order_id", order.id);

  for (const job of jobs ?? []) {
    const { data: proofs } = await supabase
      .from("proofs")
      .select("version, status, snapshot, snapshot_hash")
      .eq("job_id", job.id);
    const current = latestProof(proofs ?? []);
    const approved = Boolean(
      current &&
        current.status === "approved" &&
        hashesMatch(current.snapshot_hash, current.snapshot),
    );
    if (job.stage === "quote") {
      await advanceJobThrough(
        job.id,
        stagesAfterPayment({
          latestProofApproved: approved,
          hasCurrentProof: current !== null,
        }),
        null,
        "Payment verified.",
      );
    }
    await unlockJobFiles(job.id);
  }

  const invoice = await issueInvoice(order.id);
  const email = await customerEmail(order.placed_by);
  if (email) {
    await queueEmail({
      to: email,
      template: "order_paid",
      dedupeKey: `order:${order.id}:paid`,
      text: `Order ${order.order_number} is paid. Invoice ${invoice.invoiceNumber}.`,
      actionPath: `/orders/${order.id}`,
      actionLabel: "View the order and invoice",
      orderId: order.id,
    });
  }
  const admin = adminNotifyAddress();
  if (admin) {
    await queueEmail({
      to: admin,
      template: "new_order",
      dedupeKey: `order:${order.id}:admin-new`,
      text: `New paid order ${order.order_number}.`,
      actionPath: `/admin`,
      actionLabel: "Open the queue",
      orderId: order.id,
    });
  }

  return { orderId: order.id, alreadyPaid: false };
}

export async function unlockCheckout(orderId: string): Promise<void> {
  const supabase = createServiceSupabase();
  await supabase
    .from("orders")
    .update({ checkout_locked_until: null, checkout_provider_order_id: null })
    .eq("id", orderId)
    .eq("status", "draft");
}

async function customerEmail(userId: string): Promise<string | null> {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data.user?.email) {
    return null;
  }
  return data.user.email;
}
