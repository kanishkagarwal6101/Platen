import { describe, expect, it } from "vitest";
import {
  razorpayCheckoutSignature,
  razorpayWebhookSignature,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "@/server/payments/hmac";

describe("Razorpay HMAC", () => {
  it("accepts a matching checkout signature and rejects a mismatch", () => {
    const signature = razorpayCheckoutSignature(
      "order_123",
      "pay_456",
      "test_secret",
    );
    expect(
      verifyRazorpayCheckoutSignature(
        "order_123",
        "pay_456",
        signature,
        "test_secret",
      ),
    ).toBe(true);
    expect(
      verifyRazorpayCheckoutSignature(
        "order_123",
        "pay_456",
        "deadbeef",
        "test_secret",
      ),
    ).toBe(false);
  });

  it("verifies the webhook against the raw body", () => {
    const rawBody = '{"event":"payment.captured"}';
    const signature = razorpayWebhookSignature(rawBody, "whsec");
    expect(verifyRazorpayWebhookSignature(rawBody, signature, "whsec")).toBe(
      true,
    );
    expect(
      verifyRazorpayWebhookSignature(`${rawBody} `, signature, "whsec"),
    ).toBe(false);
  });
});
