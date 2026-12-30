import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/server/http/errors";
import { isInternalRequestAllowed } from "@/server/http/internal-auth";
import {
  PrintEngineError,
  renderPrintFiles,
} from "@/server/rendering/print-engine";
import {
  SAMPLE_LABEL_DESIGN,
  SAMPLE_LABEL_RULES,
  SAMPLE_RACE_DESIGN,
  SAMPLE_RACE_RULES,
  SAMPLE_STAMP_DESIGN,
  SAMPLE_STAMP_RULES,
} from "@/server/rendering/sample-designs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  format: z.enum(["pdf", "png", "json"]).default("pdf"),
  sample: z.enum(["race", "stamp", "label"]).default("race"),
});

function sampleFor(name: "race" | "stamp" | "label") {
  if (name === "stamp") {
    return { design: SAMPLE_STAMP_DESIGN, rules: SAMPLE_STAMP_RULES };
  }
  if (name === "label") {
    return { design: SAMPLE_LABEL_DESIGN, rules: SAMPLE_LABEL_RULES };
  }
  return { design: SAMPLE_RACE_DESIGN, rules: SAMPLE_RACE_RULES };
}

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
    sample: url.searchParams.get("sample") ?? "race",
  });
  if (!parsed.success) {
    return NextResponse.json(
      apiError(
        "INVALID_QUERY",
        "format must be pdf, png, or json; sample must be race, stamp, or label.",
      ),
      { status: 400 },
    );
  }

  try {
    const sample = sampleFor(parsed.data.sample);
    const result = await renderPrintFiles({
      design: sample.design,
      rules: sample.rules,
      names: {
        orderNumber: "DH26-00042",
        productCode:
          parsed.data.sample === "stamp"
            ? "STAMPS"
            : parsed.data.sample === "label"
              ? "LABELS"
              : "RACE-NUMBERS",
        approvalDate: new Date("2026-12-30T12:00:00Z"),
        jobNo: 1,
      },
    });

    if (parsed.data.format === "png") {
      return new NextResponse(Buffer.from(result.pngBytes), {
        headers: {
          "Content-Type": "image/png",
          "Content-Disposition": `inline; filename="${result.pngFilename ?? "print.png"}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (parsed.data.format === "json") {
      return NextResponse.json({
        sample: parsed.data.sample,
        pngWidthPx: result.pngWidthPx,
        pngHeightPx: result.pngHeightPx,
        pdfBytes: result.pdfBytes.byteLength,
        pngBytes: result.pngBytes.byteLength,
        boxes: result.boxes,
        pdfFilename: result.pdfFilename,
        pngFilename: result.pngFilename,
        elapsedMs: result.elapsedMs,
      });
    }

    return new NextResponse(Buffer.from(result.pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${result.pdfFilename ?? "print.pdf"}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof PrintEngineError) {
      return NextResponse.json(apiError(error.code, error.message, error.issues), {
        status: 422,
      });
    }
    const message =
      error instanceof Error ? error.message : "Print render failed";
    return NextResponse.json(apiError("RENDER_FAILED", message), {
      status: 500,
    });
  }
}
