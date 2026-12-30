import "server-only";

import {
  PDFDocument,
  cmyk,
  rgb,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { hexToCmyk } from "@/core/colour";
import type { DesignLayout, DrawItem } from "@/core/layout/layout-design";
import { scalePathData } from "@/core/layout/path-scale";
import { mmToPt } from "@/core/units";

export type PrintBoxes = {
  media: { x: number; y: number; width: number; height: number };
  bleed: { x: number; y: number; width: number; height: number };
  trim: { x: number; y: number; width: number; height: number };
};

export type PrintPdfOptions = {
  cutLine: boolean;
};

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

function drawItem(
  page: PDFPage,
  item: DrawItem,
  layout: DesignLayout,
  pageHeightPt: number,
): void {
  if (item.kind === "image") {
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
    drawItem(page, item, layout, pageHeightPt);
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
  const page = addLayoutPage(pdf, layout, options);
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
  for (const layout of layouts) {
    addLayoutPage(pdf, layout, options);
  }
  return { pdfBytes: await pdf.save() };
}
