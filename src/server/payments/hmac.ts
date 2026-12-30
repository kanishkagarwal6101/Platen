import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqualHex(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

/** Checkout success: HMAC-SHA256 of `order_id|payment_id` with the key secret. */
export function razorpayCheckoutSignature(
  orderId: string,
  paymentId: string,
  keySecret: string,
): string {
  return createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

export function verifyRazorpayCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  return safeEqualHex(
    razorpayCheckoutSignature(orderId, paymentId, keySecret),
    signature,
  );
}

/** Webhook: HMAC-SHA256 of the raw body with the webhook secret. */
export function razorpayWebhookSignature(
  rawBody: string,
  webhookSecret: string,
): string {
  return createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  webhookSecret: string,
): boolean {
  return safeEqualHex(
    razorpayWebhookSignature(rawBody, webhookSecret),
    signature,
  );
}
