import "server-only";

import { z } from "zod";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { createRazorpayProvider } from "@/server/payments/razorpay-provider";
import { markOrderPaid, unlockCheckout } from "./mark-order-paid";
import { PipelineError } from "@/server/pipeline/errors";

const webhookSchema = z.object({
  event: z.string(),
  payload: z
    .object({
      payment: z
        .object({
          entity: z
            .object({
              id: z.string(),
              order_id: z.string(),
              amount: z.number(),
              currency: z.string(),
              status: z.string().optional(),
            })
            .optional(),
        })
        .optional(),
      order: z
        .object({
          entity: z
            .object({
              id: z.string(),
              amount: z.number(),
              currency: z.string(),
              status: z.string().optional(),
            })
            .optional(),
        })
        .optional(),
    })
    .optional(),
});

export async function recordAndProcessWebhook(args: {
  eventId: string;
  rawBody: string;
}): Promise<{ duplicate: boolean }> {
  const supabase = createServiceSupabase();
  const parsedJson: unknown = JSON.parse(args.rawBody);
  const inserted = await supabase.from("webhook_events").insert({
    provider: "razorpay",
    event_id: args.eventId,
    payload: parsedJson as Record<string, unknown>,
  });
  if (inserted.error) {
    // Unique PK: a repeat of x-razorpay-event-id is harmless.
    return { duplicate: true };
  }

  const parsed = webhookSchema.safeParse(parsedJson);
  if (!parsed.success) {
    await supabase
      .from("webhook_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("provider", "razorpay")
      .eq("event_id", args.eventId);
    return { duplicate: false };
  }

  const event = parsed.data.event;
  const payment = parsed.data.payload?.payment?.entity;
  const orderEntity = parsed.data.payload?.order?.entity;

  try {
    if (event === "payment.failed" && payment) {
      const { data: row } = await supabase
        .from("payments")
        .select("order_id")
        .eq("provider_order_id", payment.order_id)
        .maybeSingle();
      if (row) {
        await supabase
          .from("payments")
          .update({ status: "failed" })
          .eq("provider_order_id", payment.order_id);
        await unlockCheckout(row.order_id);
      }
    }

    if (
      (event === "payment.captured" || event === "order.paid") &&
      (payment || orderEntity)
    ) {
      const providerOrderId = payment?.order_id ?? orderEntity?.id;
      const providerPaymentId = payment?.id;
      if (providerOrderId && providerPaymentId) {
        const fetched = await createRazorpayProvider().fetchPayment(providerPaymentId);
        await markOrderPaid({
          providerOrderId,
          providerPaymentId,
          amountMinor: fetched.amountMinor,
          currency: fetched.currency,
        });
      } else if (providerOrderId && orderEntity) {
        const { data: row } = await supabase
          .from("payments")
          .select("provider_payment_id, amount_minor, currency")
          .eq("provider_order_id", providerOrderId)
          .maybeSingle();
        if (row?.provider_payment_id) {
          await markOrderPaid({
            providerOrderId,
            providerPaymentId: row.provider_payment_id,
            amountMinor: orderEntity.amount,
            currency: orderEntity.currency,
          });
        }
      }
    }
  } catch (error) {
    if (!(error instanceof PipelineError && error.code === "AMOUNT_MISMATCH")) {
      throw error;
    }
  }

  await supabase
    .from("webhook_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("provider", "razorpay")
    .eq("event_id", args.eventId);

  return { duplicate: false };
}
