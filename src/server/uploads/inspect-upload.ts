import "server-only";

import { createHash } from "node:crypto";
import { Resvg } from "@resvg/resvg-js";
import {
  detectUploadKind,
  MAX_UPLOAD_BYTES,
  pixelsWithinLimit,
  readJpegSize,
  readPngSize,
} from "@/core/preflight/magic";
import { sanitiseSvg } from "@/core/preflight/svg-sanitise";
import {
  effectiveDpi,
  matchesTrimOrBleed,
} from "@/core/preflight/upload-checks";
import { renderPdfPreview } from "@/server/rendering/pdf-preview";

export type InspectedUpload = {
  kind: "pdf" | "png" | "jpeg" | "svg" | "ai-pdf" | "ai-manual";
  mime: string;
  bytes: number;
  sha256: string;
  widthPx: number | null;
  heightPx: number | null;
  widthMm: number | null;
  heightMm: number | null;
  previewPng: Uint8Array | null;
  needsStaffCheck: true;
  manualProof: boolean;
  issues: { code: string; message: string }[];
};

export class UploadInspectError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "UploadInspectError";
    this.code = code;
    this.status = status;
  }
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function pdfPointsToMm(points: number): number {
  return (points * 25.4) / 72;
}

export async function inspectUpload(args: {
  bytes: Uint8Array;
  trimWMm: number;
  trimHMm: number;
  bleedMm: number;
  targetDpi: number;
  asLogo: boolean;
}): Promise<InspectedUpload> {
  if (args.bytes.byteLength === 0) {
    throw new UploadInspectError(422, "EMPTY_FILE", "The upload is empty.");
  }
  if (args.bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new UploadInspectError(413, "FILE_TOO_LARGE", "Uploads are capped at 25 MB.");
  }

  const detected = detectUploadKind(args.bytes);
  const issues: { code: string; message: string }[] = [];
  const hash = sha256(args.bytes);

  if (detected === "unknown") {
    throw new UploadInspectError(
      422,
      "UNSUPPORTED_TYPE",
      "Upload a PDF, SVG, AI, or PNG. The file type is read from the bytes.",
    );
  }

  if (detected === "ai-manual") {
    return {
      kind: "ai-manual",
      mime: "application/illustrator",
      bytes: args.bytes.byteLength,
      sha256: hash,
      widthPx: null,
      heightPx: null,
      widthMm: null,
      heightMm: null,
      previewPng: null,
      needsStaffCheck: true,
      manualProof: true,
      issues: [
        {
          code: "AI_MANUAL_PROOF",
          message:
            "This Illustrator file was not saved with PDF compatibility. Staff will prepare the proof by hand.",
        },
      ],
    };
  }

  if (detected === "pdf") {
    try {
      const preview = await renderPdfPreview(args.bytes, 1.5);
      const widthMm = pdfPointsToMm(preview.widthPx / 1.5);
      const heightMm = pdfPointsToMm(preview.heightPx / 1.5);
      if (
        !args.asLogo &&
        !matchesTrimOrBleed(
          { wMm: widthMm, hMm: heightMm },
          { wMm: args.trimWMm, hMm: args.trimHMm },
          args.bleedMm,
        )
      ) {
        issues.push({
          code: "ASPECT_RATIO",
          message: "The page aspect ratio must match the trim or bleed size within 1%.",
        });
      }
      return {
        kind: "pdf",
        mime: "application/pdf",
        bytes: args.bytes.byteLength,
        sha256: hash,
        widthPx: preview.widthPx,
        heightPx: preview.heightPx,
        widthMm,
        heightMm,
        previewPng: preview.pngBytes,
        needsStaffCheck: true,
        manualProof: false,
        issues,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not read the PDF.";
      throw new UploadInspectError(422, "UNREADABLE_PDF", message);
    }
  }

  if (detected === "png" || detected === "jpeg") {
    const size =
      detected === "png" ? readPngSize(args.bytes) : readJpegSize(args.bytes);
    if (!size || !pixelsWithinLimit(size.widthPx, size.heightPx)) {
      throw new UploadInspectError(
        422,
        "IMAGE_SIZE",
        "The image is unreadable or larger than the pixel limit.",
      );
    }
    if (!args.asLogo) {
      const dpi = effectiveDpi(size.widthPx, size.heightPx, {
        wMm: args.trimWMm,
        hMm: args.trimHMm,
      });
      if (dpi < 150) {
        issues.push({
          code: "IMAGE_DPI_LOW",
          message: `The artwork is ${Math.round(dpi)} dpi at trim size. Need at least 150.`,
        });
      } else if (dpi < args.targetDpi) {
        issues.push({
          code: "IMAGE_DPI_SOFT",
          message: `The artwork is ${Math.round(dpi)} dpi; this product prints at ${args.targetDpi} dpi.`,
        });
      }
    }
    return {
      kind: detected,
      mime: detected === "png" ? "image/png" : "image/jpeg",
      bytes: args.bytes.byteLength,
      sha256: hash,
      widthPx: size.widthPx,
      heightPx: size.heightPx,
      widthMm: args.trimWMm,
      heightMm: args.trimHMm,
      previewPng: detected === "png" ? args.bytes : null,
      needsStaffCheck: true,
      manualProof: false,
      issues,
    };
  }

  const raw = new TextDecoder("utf-8").decode(args.bytes);
  const clean = sanitiseSvg(raw);
  const raster = new Resvg(clean, {
    fitTo: { mode: "width", value: Math.max(1, Math.round((args.trimWMm / 25.4) * 600)) },
    background: "rgba(0,0,0,0)",
  }).render();
  const png = raster.asPng();
  if (!pixelsWithinLimit(raster.width, raster.height)) {
    throw new UploadInspectError(422, "IMAGE_SIZE", "The SVG raster is too large.");
  }
  return {
    kind: "svg",
    mime: "image/svg+xml",
    bytes: args.bytes.byteLength,
    sha256: hash,
    widthPx: raster.width,
    heightPx: raster.height,
    widthMm: args.trimWMm,
    heightMm: args.trimHMm,
    previewPng: png,
    needsStaffCheck: true,
    manualProof: false,
    issues,
  };
}
