import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserApi } from "@/server/auth/session";
import { jsonError } from "@/server/http/auth-response";
import { handlePipelineRouteError } from "@/server/http/pipeline-response";
import { getRazorpayConfig } from "@/server/env";
import { createRazorpayProvider } from "@/server/payments/razorpay-provider";
import { markOrderPaid } from "@/server/checkout/mark-order-paid";
import { PipelineError } from "@/server/pipeline/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const bodySchema = z.object({
  providerOrderId: z.string().min(1).max(80),
  providerPaymentId: z.string().min(1).max(80),
  signature: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    await requireUserApi();
    if (!getRazorpayConfig()) {
      return jsonError(
        503,
        "RAZORPAY_NOT_CONFIGURED",
        "Razorpay keys are missing. Live payments are not simulated.",
      );
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Send a JSON body.");
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(422, "INVALID_PAYMENT", "Payment ids and signature are required.");
    }
    const provider = createRazorpayProvider();
    if (!provider.verifyCheckoutSignature(parsed.data)) {
      return jsonError(400, "INVALID_SIGNATURE", "Payment signature did not match.");
    }
    const fetched = await provider.fetchPayment(parsed.data.providerPaymentId);
    if (fetched.providerOrderId !== parsed.data.providerOrderId) {
      throw new PipelineError(409, "AMOUNT_MISMATCH", "Payment does not belong to this order.");
    }
    const paid = await markOrderPaid({
      providerOrderId: parsed.data.providerOrderId,
      providerPaymentId: parsed.data.providerPaymentId,
      amountMinor: fetched.amountMinor,
      currency: fetched.currency,
    });
    return NextResponse.json(paid);
  } catch (error) {
    return handlePipelineRouteError(error);
  }
}
