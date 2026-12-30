import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/server/http/errors";
import { isInternalRequestAllowed } from "@/server/http/internal-auth";
import {
  renderPhase0Pdf,
  renderPhase0Png,
  renderPhase0Print,
} from "@/server/rendering/phase0-print";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  format: z.enum(["pdf", "png", "json"]).default("pdf"),
});

export async function GET(request: Request) {
  if (!isInternalRequestAllowed(request)) {
    return NextResponse.json(
      apiError("UNAUTHORIZED", "INTERNAL_SECRET is required."),
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    format: url.searchParams.get("format") ?? "pdf",
  });
  if (!parsed.success) {
    return NextResponse.json(
      apiError("INVALID_QUERY", "format must be pdf, png, or json."),
      { status: 400 },
    );
  }

  try {
    if (parsed.data.format === "png") {
      const png = renderPhase0Png();
      return new NextResponse(Buffer.from(png.pngBytes), {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "no-store",
        },
      });
    }

    if (parsed.data.format === "json") {
      const result = await renderPhase0Print();
      return NextResponse.json({
        pngWidthPx: result.pngWidthPx,
        pngHeightPx: result.pngHeightPx,
        pdfBytes: result.pdfBytes.byteLength,
        pngBytes: result.pngBytes.byteLength,
        boxes: result.boxes,
        elapsedMs: result.elapsedMs,
      });
    }

    const pdf = await renderPhase0Pdf();
    return new NextResponse(Buffer.from(pdf.pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="phase0-race-number.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Phase 0 print render failed";
    return NextResponse.json(apiError("RENDER_FAILED", message), {
      status: 500,
    });
  }
}
