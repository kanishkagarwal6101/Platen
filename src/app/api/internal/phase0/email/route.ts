import { NextResponse } from "next/server";
import { z } from "zod";
import { createMailer } from "@/server/email/mailer";
import { apiError } from "@/server/http/errors";
import { isInternalRequestAllowed } from "@/server/http/internal-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(200).default("Digital Heroes Phase 0"),
  text: z
    .string()
    .min(1)
    .max(5000)
    .default("Phase 0 SMTP check from the Digital Heroes app."),
});

export async function POST(request: Request) {
  if (!isInternalRequestAllowed(request)) {
    return NextResponse.json(
      apiError("UNAUTHORIZED", "INTERNAL_SECRET is required."),
      { status: 401 },
    );
  }

  const json: unknown = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      apiError("INVALID_BODY", "A valid to address is required."),
      { status: 400 },
    );
  }

  const result = await createMailer().send(parsed.data);
  if (!result.ok) {
    const status = result.code === "SMTP_NOT_CONFIGURED" ? 503 : 502;
    return NextResponse.json(apiError(result.code, result.message), { status });
  }
  return NextResponse.json({ ok: true, messageId: result.messageId });
}
