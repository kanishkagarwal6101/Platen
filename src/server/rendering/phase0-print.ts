import "server-only";

import { Resvg } from "@resvg/resvg-js";
import { PDFDocument, cmyk } from "pdf-lib";
import { hexToCmyk } from "@/core/colour";
import { mmToPt, mmToPx } from "@/core/units";
import { loadJostBold } from "@/server/fonts";
import { outlineTextPath } from "@/server/rendering/outline";

/** Phase 0 spike: 210 × 148 mm race number, 3 mm bleed, 300 dpi. */
export const PHASE0_TRIM_W_MM = 210;
export const PHASE0_TRIM_H_MM = 148;
export const PHASE0_BLEED_MM = 3;
export const PHASE0_DPI = 300;

export const PHASE0_PAGE_W_MM = PHASE0_TRIM_W_MM + PHASE0_BLEED_MM * 2;
export const PHASE0_PAGE_H_MM = PHASE0_TRIM_H_MM + PHASE0_BLEED_MM * 2;
export const PHASE0_PNG_W_PX = mmToPx(PHASE0_PAGE_W_MM, PHASE0_DPI);
export const PHASE0_PNG_H_PX = mmToPx(PHASE0_PAGE_H_MM, PHASE0_DPI);

const BACKGROUND = "#F4F1EA";
const INK = "#16191A";
const ACCENT = "#BF3608";

export type Phase0PrintBoxes = {
  media: { x: number; y: number; width: number; height: number };
  bleed: { x: number; y: number; width: number; height: number };
  trim: { x: number; y: number; width: number; height: number };
};

export type Phase0PrintResult = {
  pdfBytes: Uint8Array;
  pngBytes: Uint8Array;
  pngWidthPx: number;
  pngHeightPx: number;
  boxes: Phase0PrintBoxes;
  elapsedMs: number;
};

function buildOutlinedArtwork(): {
  pageWPt: number;
  pageHPt: number;
  numberPath: string;
  labelPath: string;
} {
  const font = loadJostBold();
  const pageWPt = mmToPt(PHASE0_PAGE_W_MM);
  const pageHPt = mmToPt(PHASE0_PAGE_H_MM);
  const numberSizePt = 156.94;
  const labelSizePt = 14;
  const number = "1042";
  const label = "PHASE 0";

  const numberWidth = font.getAdvanceWidth(number, numberSizePt, {
    kerning: false,
  });
  const labelWidth = font.getAdvanceWidth(label, labelSizePt, {
    kerning: false,
  });

  const numberX = (pageWPt - numberWidth) / 2;
  const labelX = (pageWPt - labelWidth) / 2;
  const numberBaseline = pageHPt / 2 + numberSizePt * 0.35;
  const labelBaseline = pageHPt - mmToPt(PHASE0_BLEED_MM + 10);

  return {
    pageWPt,
    pageHPt,
    numberPath: outlineTextPath(
      font,
      number,
      numberX,
      numberBaseline,
      numberSizePt,
    ),
    labelPath: outlineTextPath(font, label, labelX, labelBaseline, labelSizePt),
  };
}

function buildSvg(artwork: ReturnType<typeof buildOutlinedArtwork>): string {
  const { pageWPt, pageHPt, numberPath, labelPath } = artwork;
  const bleedPt = mmToPt(PHASE0_BLEED_MM);
  const trimWPt = mmToPt(PHASE0_TRIM_W_MM);
  const trimHPt = mmToPt(PHASE0_TRIM_H_MM);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${PHASE0_PNG_W_PX}" height="${PHASE0_PNG_H_PX}" viewBox="0 0 ${pageWPt} ${pageHPt}">
  <rect width="${pageWPt}" height="${pageHPt}" fill="${BACKGROUND}"/>
  <rect x="${bleedPt}" y="${bleedPt}" width="${trimWPt}" height="${trimHPt}" fill="none" stroke="${ACCENT}" stroke-width="0.4"/>
  <path d="${numberPath}" fill="${INK}"/>
  <path d="${labelPath}" fill="${ACCENT}"/>
</svg>`;
}

export async function renderPhase0Pdf(): Promise<{
  pdfBytes: Uint8Array;
  boxes: Phase0PrintBoxes;
}> {
  const artwork = buildOutlinedArtwork();
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([artwork.pageWPt, artwork.pageHPt]);
  const bleedPt = mmToPt(PHASE0_BLEED_MM);
  const trimWPt = mmToPt(PHASE0_TRIM_W_MM);
  const trimHPt = mmToPt(PHASE0_TRIM_H_MM);

  page.setMediaBox(0, 0, artwork.pageWPt, artwork.pageHPt);
  page.setBleedBox(0, 0, artwork.pageWPt, artwork.pageHPt);
  page.setTrimBox(bleedPt, bleedPt, trimWPt, trimHPt);

  const bg = hexToCmyk(BACKGROUND);
  const ink = hexToCmyk(INK);
  const accent = hexToCmyk(ACCENT);

  page.drawRectangle({
    x: 0,
    y: 0,
    width: artwork.pageWPt,
    height: artwork.pageHPt,
    color: cmyk(bg.c, bg.m, bg.y, bg.k),
  });
  page.drawRectangle({
    x: bleedPt,
    y: bleedPt,
    width: trimWPt,
    height: trimHPt,
    borderColor: cmyk(accent.c, accent.m, accent.y, accent.k),
    borderWidth: 0.4,
  });
  page.drawSvgPath(artwork.numberPath, {
    x: 0,
    y: artwork.pageHPt,
    color: cmyk(ink.c, ink.m, ink.y, ink.k),
  });
  page.drawSvgPath(artwork.labelPath, {
    x: 0,
    y: artwork.pageHPt,
    color: cmyk(accent.c, accent.m, accent.y, accent.k),
  });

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

export function renderPhase0Png(): {
  pngBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
} {
  const svg = buildSvg(buildOutlinedArtwork());
  const resvg = new Resvg(svg, {
    font: { loadSystemFonts: false },
  });
  const rendered = resvg.render();
  return {
    pngBytes: rendered.asPng(),
    widthPx: rendered.width,
    heightPx: rendered.height,
  };
}

export async function renderPhase0Print(): Promise<Phase0PrintResult> {
  const started = Date.now();
  const pdf = await renderPhase0Pdf();
  const png = renderPhase0Png();
  return {
    pdfBytes: pdf.pdfBytes,
    pngBytes: png.pngBytes,
    pngWidthPx: png.widthPx,
    pngHeightPx: png.heightPx,
    boxes: pdf.boxes,
    elapsedMs: Date.now() - started,
  };
}
