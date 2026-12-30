import { NextResponse } from "next/server";
import { getIntegrationStatus } from "@/server/env";
import { apiError } from "@/server/http/errors";
import { isInternalRequestAllowed } from "@/server/http/internal-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isInternalRequestAllowed(request)) {
    return NextResponse.json(
      apiError("UNAUTHORIZED", "INTERNAL_SECRET is required."),
      { status: 401 },
    );
  }

  const integrations = getIntegrationStatus();
  return NextResponse.json({
    phase: 0,
    local: {
      printPdfPng: true,
      pdfUploadPreview: true,
    },
    blockedOnCredentials: {
      razorpayGbpTestPayment: !integrations.razorpay,
      smtpOutsideEmail: !integrations.smtp,
      supabase: !integrations.supabase,
    },
    integrations,
  });
}
