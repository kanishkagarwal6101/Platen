import { describe, expect, it } from "vitest";
import {
  MemoryPaidStore,
  markMemoryOrderPaid,
  processMemoryWebhook,
} from "@/server/checkout/memory-paid";

describe("webhook idempotency", () => {
  function storeWithOrder() {
    const store = new MemoryPaidStore();
    store.putOrder({
      id: "ord-1",
      status: "draft",
      grossMinor: 610,
      currency: "GBP",
      providerOrderId: "order_rzp",
      invoiceNumber: null,
      paidCount: 0,
    });
    return store;
  }

  it("marks paid once when the same event arrives three times", () => {
    const store = storeWithOrder();
    const event = {
      eventId: "evt_1",
      event: "payment.captured",
      providerOrderId: "order_rzp",
      amountMinor: 610,
      currency: "GBP",
    };
    expect(processMemoryWebhook(store, event).paid).toBe(true);
    expect(processMemoryWebhook(store, event).duplicate).toBe(true);
    expect(processMemoryWebhook(store, event).duplicate).toBe(true);
    expect(store.orders.get("ord-1")?.paidCount).toBe(1);
    expect(store.orders.get("ord-1")?.status).toBe("paid");
  });

  it("treats a second distinct paid event as already paid", () => {
    const store = storeWithOrder();
    processMemoryWebhook(store, {
      eventId: "evt_a",
      event: "payment.captured",
      providerOrderId: "order_rzp",
      amountMinor: 610,
      currency: "GBP",
    });
    const second = processMemoryWebhook(store, {
      eventId: "evt_b",
      event: "order.paid",
      providerOrderId: "order_rzp",
      amountMinor: 610,
      currency: "GBP",
    });
    expect(second.paid).toBe(true);
    expect(store.orders.get("ord-1")?.paidCount).toBe(1);
  });

  it("refuses a wrong amount and leaves the order unpaid", () => {
    const store = storeWithOrder();
    const result = markMemoryOrderPaid(store, {
      providerOrderId: "order_rzp",
      amountMinor: 1,
      currency: "GBP",
    });
    expect(result.ok).toBe(false);
    expect(store.orders.get("ord-1")?.status).toBe("draft");
  });
});
