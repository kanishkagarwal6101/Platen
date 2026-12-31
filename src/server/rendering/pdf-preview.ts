import "server-only";

import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export type PdfPreviewResult = {
  pngBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  /** Unrounded page size, for placing the page at its true scale. */
  widthPt: number;
  heightPt: number;
  pageCount: number;
};

export class PdfPreviewError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "PdfPreviewError";
    this.code = code;
  }
}

function looksLikePdf(bytes: Uint8Array): boolean {
  if (bytes.length < 5) {
    return false;
  }
  return (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  );
}

export async function renderPdfPreview(
  pdfBytes: Uint8Array,
  scale = 1.5,
  options: { background?: string } = {},
): Promise<PdfPreviewResult> {
  if (pdfBytes.byteLength === 0) {
    throw new PdfPreviewError("EMPTY_FILE", "The upload is empty.");
  }
  if (pdfBytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new PdfPreviewError(
      "FILE_TOO_LARGE",
      "Uploads are capped at 25 MB.",
    );
  }
  if (!looksLikePdf(pdfBytes)) {
    throw new PdfPreviewError(
      "NOT_PDF",
      "The file does not start with %PDF. The extension is not trusted.",
    );
  }

  const loadingTask = getDocument({
    data: pdfBytes,
    disableFontFace: true,
    useSystemFonts: true,
    verbosity: 0,
  });

  try {
    let pdf;
    try {
      pdf = await loadingTask.promise;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not read PDF";
      if (/password|encrypt/i.test(message)) {
        throw new PdfPreviewError(
          "ENCRYPTED",
          "Encrypted PDFs are not accepted.",
        );
      }
      throw new PdfPreviewError("UNREADABLE_PDF", message);
    }

    if (pdf.numPages !== 1) {
      throw new PdfPreviewError(
        "PAGE_COUNT",
        `Expected 1 page, found ${pdf.numPages}.`,
      );
    }

    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale });
    const canvas = createCanvas(
      Math.ceil(viewport.width),
      Math.ceil(viewport.height),
    );
    const canvasContext = canvas.getContext("2d");
    await page.render({
      canvas: canvas as unknown as HTMLCanvasElement,
      canvasContext: canvasContext as unknown as CanvasRenderingContext2D,
      viewport,
      ...(options.background ? { background: options.background } : {}),
    }).promise;

    return {
      pngBytes: canvas.toBuffer("image/png"),
      widthPx: canvas.width,
      heightPx: canvas.height,
      widthPt: viewport.width / scale,
      heightPt: viewport.height / scale,
      pageCount: pdf.numPages,
    };
  } finally {
    await loadingTask.destroy();
  }
}
