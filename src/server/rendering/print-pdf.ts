import "server-only";

import {
  PDFDocument,
  cmyk,
  degrees,
  rgb,
  type PDFEmbeddedPage,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { hexToCmyk } from "@/core/colour";
import type {
  DesignLayout,
  DrawItem,
  LaidOutImage,
} from "@/core/layout/layout-design";
import { scalePathData } from "@/core/layout/path-scale";
import { mmToPt } from "@/core/units";
import {
  imageFor,
  type PrintImage,
  type PrintImages,
} from "@/server/rendering/print-images";

export type PrintBoxes = {
  media: { x: number; y: number; width: number; height: number };
  bleed: { x: number; y: number; width: number; height: number };
  trim: { x: number; y: number; width: number; height: number };
};

export type PrintPdfOptions = {
  cutLine: boolean;
  images?: PrintImages;
};

type EmbeddedArt =
  | { kind: "image"; image: PDFImage }
  | { kind: "page"; page: PDFEmbeddedPage; pageRotation: number };

/** Each file is embedded once per document, however many pages place it. */
type EmbeddedArts = ReadonlyMap<string, EmbeddedArt>;

const MAGENTA = "#FF00FF";
const PT_PER_MM = 72 / 25.4;

function pdfColour(
  hex: string,
  colourMode: "cmyk" | "mono",
): ReturnType<typeof cmyk> | RGB {
  if (colourMode === "mono") {
    const value = hex.toUpperCase() === "#FFFFFF" ? 1 : 0;
    return rgb(value, value, value);
  }
  const channels = hexToCmyk(hex);
  return cmyk(channels.c, channels.m, channels.y, channels.k);
}

function drawPath(
  page: PDFPage,
  pathMm: string,
  pageHeightPt: number,
  colour: ReturnType<typeof cmyk> | RGB,
  options: { fill: boolean; strokeWidthMm?: number },
): void {
  const pathPt = scalePathData(pathMm, PT_PER_MM);
  if (options.fill) {
    page.drawSvgPath(pathPt, {
      x: 0,
      y: pageHeightPt,
      color: colour,
    });
    return;
  }
  page.drawSvgPath(pathPt, {
    x: 0,
    y: pageHeightPt,
    borderColor: colour,
    borderWidth: mmToPt(options.strokeWidthMm ?? 0.2),
  });
}

async function embedVectorPdf(pdf: PDFDocument, bytes: Uint8Array): Promise<EmbeddedArt> {
  const source = await PDFDocument.load(bytes);
  const sourcePage = source.getPage(0);
  // Viewers and our proof show the crop box, so print exactly that area.
  const crop = sourcePage.getCropBox();
  const page = await pdf.embedPage(sourcePage, {
    left: crop.x,
    bottom: crop.y,
    right: crop.x + crop.width,
    top: crop.y + crop.height,
  });
  const pageRotation = ((sourcePage.getRotation().angle % 360) + 360) % 360;
  return { kind: "page", page, pageRotation };
}

async function embedArt(pdf: PDFDocument, art: PrintImage): Promise<EmbeddedArt> {
  if (art.vectorPdf) {
    try {
      return await embedVectorPdf(pdf, art.vectorPdf);
    } catch {
      // Some valid PDFs cannot be embedded. The full-resolution raster still
      // matches the approved proof, which beats failing a paid order.
    }
  }
  const image =
    art.mime === "image/jpeg"
      ? await pdf.embedJpg(art.bytes)
      : await pdf.embedPng(art.bytes);
  return { kind: "image", image };
}

async function embedLayoutArt(
  pdf: PDFDocument,
  layouts: readonly DesignLayout[],
  images: PrintImages | undefined,
): Promise<EmbeddedArts> {
  const embedded = new Map<string, EmbeddedArt>();
  for (const layout of layouts) {
    for (const item of layout.items) {
      if (item.kind === "image" && !embedded.has(item.assetId)) {
        embedded.set(item.assetId, await embedArt(pdf, imageFor(images, item.assetId)));
      }
    }
  }
  return embedded;
}

function drawImageItem(
  page: PDFPage,
  item: LaidOutImage,
  art: EmbeddedArt,
  pageHeightPt: number,
): void {
  const pageRotation = art.kind === "page" ? art.pageRotation : 0;
  const quarterTurned = pageRotation === 90 || pageRotation === 270;
  const widthPt = mmToPt(quarterTurned ? item.hMm : item.wMm);
  const heightPt = mmToPt(quarterTurned ? item.wMm : item.hMm);
  // Layout angles run clockwise with y down; PDF angles run anticlockwise. A
  // flip reverses the direction of the turn that was baked into the source page.
  const clockwise = item.rotation + (item.flipX ? -pageRotation : pageRotation);
  const angle = (-clockwise * Math.PI) / 180;
  // pdf-lib turns artwork about its bottom-left corner, so find where that
  // corner lands when the piece turns about its centre.
  const cornerX = item.flipX ? widthPt / 2 : -widthPt / 2;
  const cornerY = -heightPt / 2;
  const centreX = mmToPt(item.xMm + item.wMm / 2);
  const centreY = pageHeightPt - mmToPt(item.yMm + item.hMm / 2);
  const placement = {
    x: centreX + cornerX * Math.cos(angle) - cornerY * Math.sin(angle),
    y: centreY + cornerX * Math.sin(angle) + cornerY * Math.cos(angle),
    width: item.flipX ? -widthPt : widthPt,
    height: heightPt,
    rotate: degrees(-clockwise),
  };
  if (art.kind === "page") {
    page.drawPage(art.page, placement);
    return;
  }
  page.drawImage(art.image, placement);
}

function drawItem(
  page: PDFPage,
  item: DrawItem,
  layout: DesignLayout,
  pageHeightPt: number,
  arts: EmbeddedArts,
): void {
  if (item.kind === "image") {
    const art = arts.get(item.assetId);
    if (!art) {
      throw new Error("An image was not embedded before drawing.");
    }
    drawImageItem(page, item, art, pageHeightPt);
    return;
  }
  const colour = pdfColour(item.colour, layout.colourMode);
  if (item.kind === "stroke") {
    drawPath(page, item.pathMm, pageHeightPt, colour, {
      fill: false,
      strokeWidthMm: item.strokeWidthMm,
    });
    return;
  }
  drawPath(page, item.pathMm, pageHeightPt, colour, { fill: true });
}

function addLayoutPage(
  pdf: PDFDocument,
  layout: DesignLayout,
  options: PrintPdfOptions,
  arts: EmbeddedArts,
): PDFPage {
  const pageWidthPt = mmToPt(layout.pageWidthMm);
  const pageHeightPt = mmToPt(layout.pageHeightMm);
  const bleedPt = mmToPt(layout.bleedMm);
  const trimWidthPt = mmToPt(layout.trimWidthMm);
  const trimHeightPt = mmToPt(layout.trimHeightMm);

  const page = pdf.addPage([pageWidthPt, pageHeightPt]);
  page.setMediaBox(0, 0, pageWidthPt, pageHeightPt);
  page.setBleedBox(0, 0, pageWidthPt, pageHeightPt);
  page.setTrimBox(bleedPt, bleedPt, trimWidthPt, trimHeightPt);

  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageWidthPt,
    height: pageHeightPt,
    color: pdfColour("#FFFFFF", layout.colourMode),
  });
  if (layout.background) {
    drawPath(
      page,
      layout.background.pathMm,
      pageHeightPt,
      pdfColour(layout.background.colour, layout.colourMode),
      { fill: true },
    );
  }

  for (const item of layout.items) {
    drawItem(page, item, layout, pageHeightPt, arts);
  }

  if (options.cutLine) {
    drawPath(
      page,
      layout.trimPathMm,
      pageHeightPt,
      pdfColour(MAGENTA, layout.colourMode === "mono" ? "cmyk" : layout.colourMode),
      { fill: false, strokeWidthMm: 0.1 },
    );
  }
  return page;
}

export async function renderPrintPdf(
  layout: DesignLayout,
  options: PrintPdfOptions,
): Promise<{ pdfBytes: Uint8Array; boxes: PrintBoxes }> {
  const pdf = await PDFDocument.create();
  const arts = await embedLayoutArt(pdf, [layout], options.images);
  const page = addLayoutPage(pdf, layout, options, arts);
  const pdfBytes = await pdf.save();
  return {
    pdfBytes,
    boxes: {
      media: page.getMediaBox(),
      bleed: page.getBleedBox(),
      trim: page.getTrimBox(),
    },
  };
}

/** One page per CSV row. Used for the main J1-PRINT.pdf (SPEC §8.4). */
export async function renderPrintPdfPages(
  layouts: readonly DesignLayout[],
  options: PrintPdfOptions,
): Promise<{ pdfBytes: Uint8Array }> {
  if (layouts.length === 0) {
    throw new Error("Cannot render a PDF with no pages.");
  }
  const pdf = await PDFDocument.create();
  const arts = await embedLayoutArt(pdf, layouts, options.images);
  for (const layout of layouts) {
    addLayoutPage(pdf, layout, options, arts);
  }
  return { pdfBytes: await pdf.save() };
}
