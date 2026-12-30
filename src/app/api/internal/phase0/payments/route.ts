import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, IntegrationNotConfiguredError } from "@/server/http/errors";
import { isInternalRequestAllowed } from "@/server/http/internal-auth";
import { createRazorpayProvider } from "@/server/payments/razorpay-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  amountMinor: z.number().int().positive(),
  currency: z.string().length(3),
  receipt: z.string().min(1).max(40),
});

/** Creates a real Razorpay order when keys exist. Never fakes a successful payment. */
export async function POST(request: Request) {
  if (!isInternalRequestAllowed(request)) {
    return NextResponse.json(
      apiError("UNAUTHORIZED", "INTERNAL_SECRET is required."),
      { status: 401 },
    );
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      apiError("INVALID_BODY", "amountMinor, currency, and receipt are required."),
      { status: 400 },
    );
  }

  try {
    const order = await createRazorpayProvider().createOrder(parsed.data);
    return NextResponse.json(order);
  } catch (error) {
    if (error instanceof IntegrationNotConfiguredError) {
      return NextResponse.json(apiError(error.code, error.message), {
        status: 503,
      });
    }
    const message =
      error instanceof Error ? error.message : "Razorpay order create failed";
    return NextResponse.json(apiError("RAZORPAY_ERROR", message), {
      status: 502,
    });
  }
}
