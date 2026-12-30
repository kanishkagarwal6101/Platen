import { NextResponse } from "next/server";
import { apiError } from "@/server/http/errors";
import { isInternalRequestAllowed } from "@/server/http/internal-auth";
import {
  PdfPreviewError,
  renderPdfPreview,
} from "@/server/rendering/pdf-preview";
import { renderPhase0Pdf } from "@/server/rendering/phase0-print";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readPdfBytes(request: Request): Promise<Uint8Array> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new PdfPreviewError("MISSING_FILE", "Attach a PDF as form field file.");
    }
    return new Uint8Array(await file.arrayBuffer());
  }
  return new Uint8Array(await request.arrayBuffer());
}

export async function GET(request: Request) {
  if (!isInternalRequestAllowed(request)) {
    return NextResponse.json(
      apiError("UNAUTHORIZED", "INTERNAL_SECRET is required."),
      { status: 401 },
    );
  }

  try {
    const pdf = await renderPhase0Pdf();
    const preview = await renderPdfPreview(pdf.pdfBytes);
    return new NextResponse(Buffer.from(preview.pngBytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "X-Preview-Width": String(preview.widthPx),
        "X-Preview-Height": String(preview.heightPx),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "PDF preview failed";
    return NextResponse.json(apiError("PREVIEW_FAILED", message), {
      status: 500,
    });
  }
}

export async function POST(request: Request) {
  if (!isInternalRequestAllowed(request)) {
    return NextResponse.json(
      apiError("UNAUTHORIZED", "INTERNAL_SECRET is required."),
      { status: 401 },
    );
  }

  try {
    const bytes = await readPdfBytes(request);
    const preview = await renderPdfPreview(bytes);
    return new NextResponse(Buffer.from(preview.pngBytes), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "X-Preview-Width": String(preview.widthPx),
        "X-Preview-Height": String(preview.heightPx),
      },
    });
  } catch (error) {
    if (error instanceof PdfPreviewError) {
      const status = error.code === "FILE_TOO_LARGE" ? 413 : 422;
      return NextResponse.json(apiError(error.code, error.message), { status });
    }
    const message =
      error instanceof Error ? error.message : "PDF preview failed";
    return NextResponse.json(apiError("PREVIEW_FAILED", message), {
      status: 500,
    });
  }
}
