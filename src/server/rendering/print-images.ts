import "server-only";

import { createCanvas, loadImage } from "@napi-rs/canvas";
import { Resvg } from "@resvg/resvg-js";
import type { UploadArtSize } from "@/core/layout/upload-design";
import {
  detectUploadKind,
  MAX_DECODED_PIXELS,
  pixelsWithinLimit,
  readJpegSize,
  readPngSize,
} from "@/core/preflight/magic";
import { sanitiseSvg } from "@/core/preflight/svg-sanitise";
import { ptToMm } from "@/core/units";
import { renderPdfPreview } from "@/server/rendering/pdf-preview";

export type PrintImage = {
  bytes: Uint8Array;
  mime: "image/png" | "image/jpeg";
  /** Original PDF, drawn as vectors in the print PDF (SPEC §8). */
  vectorPdf: Uint8Array | null;
};

/** Image data for a design, keyed by the element's assetId. */
export type PrintImages = Readonly<Record<string, PrintImage>>;

export class PrintImageError extends Error {
  readonly code = "IMAGE_UNAVAILABLE";

  constructor(message = "An image in this design could not be read.") {
    super(message);
    this.name = "PrintImageError";
  }
}

/** Longest side for logos that have no pixels of their own (PDF and SVG). */
export const VECTOR_LOGO_PX = 2400;
/** Detail beyond this is invisible in print and only slows large runs down. */
const MAX_PRINT_DPI = 600;
const MONO_THRESHOLD = 128;
const TRANSPARENT = "rgba(0,0,0,0)";

export function imageFor(images: PrintImages | undefined, assetId: string): PrintImage {
  const image = images?.[assetId];
  if (!image) {
    // Printing without a logo would look finished and be wrong, so stop instead.
    throw new PrintImageError("A logo in this design has no stored file. Upload it again.");
  }
  return image;
}

function svgSource(bytes: Uint8Array): string {
  return sanitiseSvg(new TextDecoder("utf-8").decode(bytes));
}

function rasteriseSvg(bytes: Uint8Array, widthPx: number): Uint8Array {
  return new Resvg(svgSource(bytes), {
    fitTo: { mode: "width", value: Math.max(1, Math.round(widthPx)) },
    background: TRANSPARENT,
  })
    .render()
    .asPng();
}

/** pdf.js takes ownership of the buffer it is given, so always hand it a copy. */
async function rasterisePdf(bytes: Uint8Array, scale: number) {
  return renderPdfPreview(bytes.slice(), scale, { background: TRANSPARENT });
}

export async function measureArtwork(bytes: Uint8Array): Promise<UploadArtSize> {
  const kind = detectUploadKind(bytes);
  if (kind === "pdf") {
    const page = await rasterisePdf(bytes, 1);
    return { kind: "physical", wMm: ptToMm(page.widthPt), hMm: ptToMm(page.heightPt) };
  }
  if (kind === "png" || kind === "jpeg") {
    const size = kind === "png" ? readPngSize(bytes) : readJpegSize(bytes);
    if (!size) {
      throw new PrintImageError();
    }
    return { kind: "proportions", w: size.widthPx, h: size.heightPx };
  }
  if (kind === "svg") {
    const svg = new Resvg(svgSource(bytes));
    return { kind: "proportions", w: svg.width, h: svg.height };
  }
  throw new PrintImageError(
    "This file cannot be turned into a proof automatically. Replace the artwork with a PDF.",
  );
}

/** Pixel size a logo counts as when print readiness is scored. */
export async function rasteriseLogo(
  bytes: Uint8Array,
): Promise<{ bytes: Uint8Array; mime: PrintImage["mime"]; widthPx: number; heightPx: number }> {
  const kind = detectUploadKind(bytes);
  if (kind === "png" || kind === "jpeg") {
    const size = kind === "png" ? readPngSize(bytes) : readJpegSize(bytes);
    if (!size || !pixelsWithinLimit(size.widthPx, size.heightPx)) {
      throw new PrintImageError();
    }
    return { bytes, mime: kind === "png" ? "image/png" : "image/jpeg", ...size };
  }
  const size = await measureArtwork(bytes);
  const w = size.kind === "physical" ? size.wMm : size.w;
  const h = size.kind === "physical" ? size.hMm : size.h;
  const widthPx = (VECTOR_LOGO_PX * w) / Math.max(w, h);
  const png =
    kind === "pdf"
      ? (await rasterisePdf(bytes, widthPx / ((w / 25.4) * 72))).pngBytes
      : rasteriseSvg(bytes, widthPx);
  const actual = readPngSize(png);
  if (!actual) {
    throw new PrintImageError();
  }
  return { bytes: png, mime: "image/png", ...actual };
}

/** Mono products print one ink, so every pixel becomes black or nothing. */
async function toMono(bytes: Uint8Array): Promise<Uint8Array> {
  const image = await loadImage(Buffer.from(bytes));
  const canvas = createCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, image.width, image.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] ?? 0;
    const luma =
      0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);
    const onWhite = luma * (alpha / 255) + 255 * (1 - alpha / 255);
    data[i] = 0;
    data[i + 1] = 0;
    data[i + 2] = 0;
    data[i + 3] = onWhite < MONO_THRESHOLD ? 255 : 0;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas.toBuffer("image/png");
}

async function shrinkTo(
  source: { bytes: Uint8Array; mime: PrintImage["mime"]; widthPx: number; heightPx: number },
  maxWidthPx: number,
  maxHeightPx: number,
): Promise<{ bytes: Uint8Array; mime: PrintImage["mime"] }> {
  const scale = Math.max(maxWidthPx / source.widthPx, maxHeightPx / source.heightPx);
  if (scale >= 1) {
    return { bytes: source.bytes, mime: source.mime };
  }
  const image = await loadImage(Buffer.from(source.bytes));
  const width = Math.max(1, Math.ceil(source.widthPx * scale));
  const height = Math.max(1, Math.ceil(source.heightPx * scale));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  return { bytes: canvas.toBuffer("image/png"), mime: "image/png" };
}

/** Turn stored artwork into something both the PNG and the PDF renderer can place. */
export async function preparePrintImage(args: {
  bytes: Uint8Array;
  /** Largest printed size of this image in the design. */
  boxWMm: number;
  boxHMm: number;
  dpi: number;
  colourMode: "cmyk" | "mono";
}): Promise<PrintImage> {
  const kind = detectUploadKind(args.bytes);
  const dpi = Math.min(args.dpi, MAX_PRINT_DPI);
  let widthPx = Math.max(1, (args.boxWMm / 25.4) * dpi);
  let heightPx = Math.max(1, (args.boxHMm / 25.4) * dpi);
  const overLimit = (widthPx * heightPx) / MAX_DECODED_PIXELS;
  if (overLimit > 1) {
    widthPx /= Math.sqrt(overLimit);
    heightPx /= Math.sqrt(overLimit);
  }

  let raster: { bytes: Uint8Array; mime: PrintImage["mime"] };
  if (kind === "png" || kind === "jpeg") {
    raster = await shrinkTo(await rasteriseLogo(args.bytes), widthPx, heightPx);
  } else if (kind === "pdf") {
    const size = await measureArtwork(args.bytes);
    const wMm = size.kind === "physical" ? size.wMm : args.boxWMm;
    const page = await rasterisePdf(args.bytes, widthPx / ((wMm / 25.4) * 72));
    raster = { bytes: page.pngBytes, mime: "image/png" };
  } else if (kind === "svg") {
    raster = { bytes: rasteriseSvg(args.bytes, widthPx), mime: "image/png" };
  } else {
    throw new PrintImageError();
  }

  if (args.colourMode === "mono") {
    // Vectors are dropped here: a colour PDF would print differently from the
    // black-only proof the customer approved.
    return { bytes: await toMono(raster.bytes), mime: "image/png", vectorPdf: null };
  }
  return { ...raster, vectorPdf: kind === "pdf" ? args.bytes : null };
}
