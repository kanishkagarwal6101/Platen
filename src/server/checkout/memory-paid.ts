/**
 * In-memory paid-order store used by local webhook idempotency tests.
 * Production uses the Supabase-backed markOrderPaid path.
 */

export type MemoryOrder = {
  id: string;
  status: "draft" | "paid" | "cancelled";
  grossMinor: number;
  currency: string;
  providerOrderId: string | null;
  invoiceNumber: string | null;
  paidCount: number;
};

export type MemoryWebhook = {
  eventId: string;
  processed: boolean;
};

export class MemoryPaidStore {
  readonly orders = new Map<string, MemoryOrder>();
  readonly webhooks = new Map<string, MemoryWebhook>();

  putOrder(order: MemoryOrder): void {
    this.orders.set(order.id, order);
  }

  findByProviderOrderId(providerOrderId: string): MemoryOrder | undefined {
    for (const order of this.orders.values()) {
      if (order.providerOrderId === providerOrderId) {
        return order;
      }
    }
    return undefined;
  }
}

export function markMemoryOrderPaid(
  store: MemoryPaidStore,
  args: {
    providerOrderId: string;
    amountMinor: number;
    currency: string;
  },
): { ok: true; alreadyPaid: boolean } | { ok: false; code: string; message: string } {
  const order = store.findByProviderOrderId(args.providerOrderId);
  if (!order) {
    return { ok: false, code: "NOT_FOUND", message: "Not found." };
  }
  if (args.amountMinor !== order.grossMinor || args.currency !== order.currency) {
    return {
      ok: false,
      code: "AMOUNT_MISMATCH",
      message: "Paid amount or currency does not match the order.",
    };
  }
  if (order.status === "paid") {
    return { ok: true, alreadyPaid: true };
  }
  order.status = "paid";
  order.paidCount += 1;
  order.invoiceNumber = order.invoiceNumber ?? `INV-TEST-${order.id}`;
  return { ok: true, alreadyPaid: false };
}

export function processMemoryWebhook(
  store: MemoryPaidStore,
  args: {
    eventId: string;
    event: string;
    providerOrderId: string;
    amountMinor: number;
    currency: string;
  },
): { duplicate: boolean; paid: boolean; code?: string } {
  const existing = store.webhooks.get(args.eventId);
  if (existing?.processed) {
    return { duplicate: true, paid: store.findByProviderOrderId(args.providerOrderId)?.status === "paid" };
  }
  store.webhooks.set(args.eventId, { eventId: args.eventId, processed: false });

  if (args.event === "payment.failed") {
    const order = store.findByProviderOrderId(args.providerOrderId);
    if (order && order.status !== "paid") {
      order.status = "draft";
    }
    store.webhooks.set(args.eventId, { eventId: args.eventId, processed: true });
    return { duplicate: false, paid: false };
  }

  if (args.event === "order.paid" || args.event === "payment.captured") {
    const result = markMemoryOrderPaid(store, args);
    store.webhooks.set(args.eventId, { eventId: args.eventId, processed: true });
    if (!result.ok) {
      return { duplicate: false, paid: false, code: result.code };
    }
    return { duplicate: false, paid: true };
  }

  store.webhooks.set(args.eventId, { eventId: args.eventId, processed: true });
  return { duplicate: false, paid: false };
}
