import { NextResponse } from "next/server";
import { getRazorpayConfig } from "@/server/env";
import { apiError } from "@/server/http/errors";
import { createRazorpayProvider } from "@/server/payments/razorpay-provider";
import { recordAndProcessWebhook } from "@/server/checkout/webhook";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "@/server/env";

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

  const eventId = request.headers.get("x-razorpay-event-id") ?? "";
  if (!eventId) {
    return NextResponse.json(
      apiError("MISSING_EVENT_ID", "x-razorpay-event-id is required."),
      { status: 400 },
    );
  }

  if (!getSupabasePublicConfig() || !getSupabaseSecretKey()) {
    return NextResponse.json(
      apiError(
        "SUPABASE_NOT_CONFIGURED",
        "Webhook received, but orders cannot be marked paid without Supabase.",
      ),
      { status: 503 },
    );
  }

  const result = await recordAndProcessWebhook({ eventId, rawBody });
  return NextResponse.json({ received: true, duplicate: result.duplicate });
}
