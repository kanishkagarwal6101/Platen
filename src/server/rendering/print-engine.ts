import "server-only";

import type { Design } from "@/core/layout/design";
import { layoutDesign } from "@/core/layout/layout-design";
import { mirrorLayout } from "@/core/layout/mirror-layout";
import {
  printFilename,
  printOutputLabel,
} from "@/core/naming/print-filename";
import { loadFontMap } from "@/server/fonts";
import type { PrintImages } from "@/server/rendering/print-images";
import { renderPrintPdf, type PrintBoxes } from "@/server/rendering/print-pdf";
import { renderPrintPng } from "@/server/rendering/print-png";

export type PrintEngineRules = {
  bleedMm: number;
  dpi: number;
  colourMode: "cmyk" | "mono";
  mirror: boolean;
  cutLine: boolean;
};

export type PrintNameParts = {
  orderNumber: string;
  productCode: string;
  approvalDate: Date;
  jobNo: number;
  rowNo?: number;
  firstMappedValue?: string;
};

export type PrintEngineResult = {
  pdfBytes: Uint8Array;
  pngBytes: Uint8Array;
  pngWidthPx: number;
  pngHeightPx: number;
  boxes: PrintBoxes;
  pdfFilename: string | null;
  pngFilename: string | null;
  elapsedMs: number;
};

export class PrintEngineError extends Error {
  readonly code: string;
  readonly issues: unknown[];

  constructor(code: string, message: string, issues: unknown[] = []) {
    super(message);
    this.name = "PrintEngineError";
    this.code = code;
    this.issues = issues;
  }
}

function fontIdsFromDesign(design: Design): string[] {
  const ids = new Set<string>();
  for (const element of design.elements) {
    if (element.type === "text") {
      ids.add(element.fontId);
    }
  }
  return [...ids];
}

export async function renderPrintFiles(args: {
  design: Design;
  rules: PrintEngineRules;
  fields?: Readonly<Record<string, string>>;
  names?: PrintNameParts;
  images?: PrintImages;
}): Promise<PrintEngineResult> {
  const started = Date.now();
  const laid = layoutDesign({
    design: args.design,
    fonts: loadFontMap(fontIdsFromDesign(args.design)),
    print: {
      bleedMm: args.rules.bleedMm,
      colourMode: args.rules.colourMode,
    },
    fields: args.fields,
  });
  if (!laid.ok) {
    throw new PrintEngineError(
      laid.issues[0]?.code ?? "LAYOUT_FAILED",
      laid.issues[0]?.message ?? "Layout failed",
      laid.issues,
    );
  }

  // Preview and proof stay readable; only production output is mirrored.
  const production = args.rules.mirror ? mirrorLayout(laid.layout) : laid.layout;
  const pdf = await renderPrintPdf(production, {
    cutLine: args.rules.cutLine,
    images: args.images,
  });
  const png = renderPrintPng(production, args.rules.dpi, args.images);

  const output = args.names
    ? printOutputLabel({
        jobNo: args.names.jobNo,
        rowNo: args.names.rowNo,
        firstMappedValue: args.names.firstMappedValue,
      })
    : null;

  return {
    pdfBytes: pdf.pdfBytes,
    pngBytes: png.pngBytes,
    pngWidthPx: png.widthPx,
    pngHeightPx: png.heightPx,
    boxes: pdf.boxes,
    pdfFilename:
      args.names && output
        ? printFilename({
            ...args.names,
            output,
            extension: "pdf",
          })
        : null,
    pngFilename:
      args.names && output
        ? printFilename({
            ...args.names,
            output,
            extension: "png",
          })
        : null,
    elapsedMs: Date.now() - started,
  };
}
