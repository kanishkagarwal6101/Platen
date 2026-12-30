import "server-only";

import Razorpay from "razorpay";
import { getRazorpayConfig } from "@/server/env";
import { IntegrationNotConfiguredError } from "@/server/http/errors";
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "@/server/payments/hmac";
import type {
  CreatePaymentOrderInput,
  CreatePaymentOrderResult,
  PaymentProvider,
  VerifyCheckoutInput,
} from "@/server/payments/types";

function requireConfig() {
  const config = getRazorpayConfig();
  if (!config) {
    throw new IntegrationNotConfiguredError(
      "RAZORPAY_NOT_CONFIGURED",
      "Razorpay keys are missing. Add NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. Live payments are not simulated.",
    );
  }
  return config;
}

export function createRazorpayProvider(): PaymentProvider {
  return {
    async createOrder(
      input: CreatePaymentOrderInput,
    ): Promise<CreatePaymentOrderResult> {
      const config = requireConfig();
      const client = new Razorpay({
        key_id: config.keyId,
        key_secret: config.keySecret,
      });
      const order = await client.orders.create({
        amount: input.amountMinor,
        currency: input.currency,
        receipt: input.receipt,
      });
      const amountMinor =
        typeof order.amount === "number"
          ? order.amount
          : Number.parseInt(String(order.amount), 10);
      return {
        provider: "razorpay",
        providerOrderId: order.id,
        amountMinor,
        currency: order.currency,
        keyId: config.keyId,
      };
    },

    verifyCheckoutSignature(input: VerifyCheckoutInput): boolean {
      const config = getRazorpayConfig();
      if (!config) {
        return false;
      }
      return verifyRazorpayCheckoutSignature(
        input.providerOrderId,
        input.providerPaymentId,
        input.signature,
        config.keySecret,
      );
    },

    verifyWebhookSignature(rawBody: string, signature: string): boolean {
      const config = getRazorpayConfig();
      if (!config?.webhookSecret) {
        return false;
      }
      return verifyRazorpayWebhookSignature(
        rawBody,
        signature,
        config.webhookSecret,
      );
    },
  };
}
