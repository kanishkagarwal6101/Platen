import "server-only";

import { z } from "zod";
import { getRazorpayConfig } from "@/server/env";
import { IntegrationNotConfiguredError } from "@/server/http/errors";
import { createRazorpayProvider } from "@/server/payments/razorpay-provider";
import { PipelineError } from "@/server/pipeline/errors";
import { createServiceSupabase } from "@/server/supabase/admin-client";
import { repriceDraftOrder } from "./reprice-order";

export const addressSchema = z.object({
  name: z.string().min(1).max(120),
  line1: z.string().min(1).max(120),
  line2: z.string().max(120).optional(),
  city: z.string().min(1).max(80),
  postcode: z.string().min(1).max(20),
  country: z.string().min(1).max(80),
});

export const checkoutSchema = z.object({
  billing: addressSchema,
  delivery: addressSchema,
  acceptPriceChange: z.boolean().optional(),
});

export async function startCheckout(args: {
  accountId: string;
  userId: string;
  input: z.infer<typeof checkoutSchema>;
}) {
  if (!getRazorpayConfig()) {
    throw new IntegrationNotConfiguredError(
      "RAZORPAY_NOT_CONFIGURED",
      "Razorpay keys are missing. Add NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. Live payments are not simulated.",
    );
  }

  const supabase = createServiceSupabase();
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, checkout_locked_until, checkout_provider_order_id, order_number")
    .eq("account_id", args.accountId)
    .eq("status", "draft")
    .maybeSingle();
  if (!order) {
    throw new PipelineError(404, "NOT_FOUND", "Not found.");
  }
  if (
    order.checkout_locked_until &&
    new Date(order.checkout_locked_until).getTime() > Date.now()
  ) {
    const providerOrderId = order.checkout_provider_order_id;
    const paid = providerOrderId
      ? await createRazorpayProvider().fetchOrderPaid(providerOrderId)
      : false;
    if (paid) {
      throw new PipelineError(
        409,
        "CHECKOUT_LOCKED",
        "This order is already being paid. Wait or try again if the payment failed.",
      );
    }
    // SPEC §9.3: unlock on failure once Razorpay confirms no payment was made.
    await supabase
      .from("orders")
      .update({ checkout_locked_until: null, checkout_provider_order_id: null })
      .eq("id", order.id)
      .eq("status", "draft");
  }

  const preview = await repriceDraftOrder(order.id, { persist: false });
  if (preview.priceChanged && args.input.acceptPriceChange !== true) {
    throw new PipelineError(
      409,
      "PRICE_CHANGED",
      "A price changed since the job was saved. Review the new total and accept it.",
      preview.jobs
        .filter((job) => job.priceChanged)
        .map((job) => ({
          jobId: job.jobId,
          oldGrossMinor: job.storedGrossMinor,
          newGrossMinor: job.grossMinor,
        })),
    );
  }
  const priced = await repriceDraftOrder(order.id, { persist: true });

  await supabase
    .from("orders")
    .update({
      billing: args.input.billing,
      delivery: args.input.delivery,
      placed_by: args.userId,
    })
    .eq("id", order.id);

  const provider = createRazorpayProvider();
  const created = await provider.createOrder({
    amountMinor: priced.grossMinor,
    currency: priced.currency,
    receipt: order.order_number.slice(0, 40),
  });

  const lockUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await supabase
    .from("orders")
    .update({
      checkout_locked_until: lockUntil,
      checkout_provider_order_id: created.providerOrderId,
    })
    .eq("id", order.id);

  await supabase.from("payments").insert({
    order_id: order.id,
    provider: "razorpay",
    provider_order_id: created.providerOrderId,
    amount_minor: priced.grossMinor,
    currency: priced.currency,
    status: "created",
  });

  return {
    orderId: order.id,
    providerOrderId: created.providerOrderId,
    amountMinor: created.amountMinor,
    currency: created.currency,
    keyId: created.keyId,
    grossMinor: priced.grossMinor,
  };
}
