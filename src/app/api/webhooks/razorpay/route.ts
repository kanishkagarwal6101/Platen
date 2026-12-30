import { NextResponse } from "next/server";
import { getRazorpayConfig } from "@/server/env";
import { apiError } from "@/server/http/errors";
import { createRazorpayProvider } from "@/server/payments/razorpay-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = getRazorpayConfig();
  if (!config?.webhookSecret) {
    return NextResponse.json(
      apiError(
        "RAZORPAY_NOT_CONFIGURED",
        "Razorpay webhook secret is missing. Live payments are not simulated.",
      ),
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const provider = createRazorpayProvider();
  if (!provider.verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      apiError("INVALID_SIGNATURE", "Webhook signature did not match."),
      { status: 400 },
    );
  }

  // Phase 5 will persist webhook_events and call markOrderPaid().
  // Acknowledge quickly so Razorpay does not retry while later work is unfinished.
  return NextResponse.json({ received: true, processed: false, phase: 0 });
}
