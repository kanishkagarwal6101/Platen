import { fitText, textWidthMm } from "../fitting/fit-text";
import {
  commandsToPathData,
  lineHeightEm,
  type FontMap,
  type PathCommand,
} from "../fitting/glyph-font";
import { ptToMm } from "../units";
import type {
  Design,
  ImageElement,
  ShapeElement,
  TextElement,
} from "./design";
import {
  ellipsePath,
  linePath,
  rectPath,
  rotatePathCommands,
  trimShapePath,
} from "./geometry";

export type PrintLayoutRules = {
  bleedMm: number;
  colourMode: "cmyk" | "mono";
};

export type LayoutIssue = {
  elementId: string;
  code: "FIT_OVERFLOW" | "MISSING_GLYPH" | "UNKNOWN_FONT";
  message: string;
};

export type LaidOutPath = {
  kind: "fill" | "stroke";
  commands: PathCommand[];
  pathMm: string;
  colour: string;
  strokeWidthMm?: number;
  elementId?: string;
};

export type LaidOutImage = {
  kind: "image";
  elementId: string;
  assetId: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  rotation: number;
  /** Set on mirrored production output, so the pixels flip as well as the box. */
  flipX?: boolean;
};

export type DrawItem = LaidOutPath | LaidOutImage;

export type DesignLayout = {
  pageWidthMm: number;
  pageHeightMm: number;
  trimWidthMm: number;
  trimHeightMm: number;
  bleedMm: number;
  trimShape: Design["trim"]["shape"];
  trimRadiusMm: number | undefined;
  colourMode: "cmyk" | "mono";
  background: LaidOutPath | null;
  items: DrawItem[];
  trimCommands: PathCommand[];
  trimPathMm: string;
  bleedCommands: PathCommand[];
  bleedPathMm: string;
};

export type LayoutDesignResult =
  | { ok: true; layout: DesignLayout }
  | { ok: false; issues: LayoutIssue[] };

export type LayoutDesignInput = {
  design: Design;
  fonts: FontMap;
  print: PrintLayoutRules;
  fields?: Readonly<Record<string, string>>;
};

function ink(colour: string, colourMode: "cmyk" | "mono"): string {
  return colourMode === "mono" ? "#000000" : colour;
}

function outlineTextCommands(
  font: FontMap[string],
  text: string,
  xMm: number,
  baselineMm: number,
  sizeMm: number,
  tracking: number,
): PathCommand[] {
  const chars = [...text];
  const commands: PathCommand[] = [];
  let cursor = xMm;
  const trackingMm = tracking * sizeMm;
  for (let i = 0; i < chars.length; i += 1) {
    const char = chars[i];
    if (char === undefined) {
      continue;
    }
    commands.push(...font.glyphCommands(char, cursor, baselineMm, sizeMm));
    cursor += font.advanceWidthEm(char) * sizeMm;
    if (i < chars.length - 1) {
      cursor += trackingMm;
    }
  }
  return commands;
}

function layoutText(
  element: TextElement,
  input: LayoutDesignInput,
  bleedMm: number,
): { item: LaidOutPath } | { issue: LayoutIssue } {
  const font = input.fonts[element.fontId];
  if (!font) {
    return {
      issue: {
        elementId: element.id,
        code: "UNKNOWN_FONT",
        message: `Unknown font ${element.fontId}`,
      },
    };
  }

  const text =
    element.field && input.fields && element.field in input.fields
      ? (input.fields[element.field] ?? element.text)
      : element.text;

  const fitted = fitText({
    text,
    font,
    boxWidthMm: element.w,
    boxHeightMm: element.h,
    minPt: element.fit.minPt,
    maxPt: element.fit.maxPt,
    tracking: element.fit.tracking,
    minTracking: element.fit.minTracking,
  });

  if (!fitted.ok) {
    if (fitted.code === "MISSING_GLYPH") {
      return {
        issue: {
          elementId: element.id,
          code: "MISSING_GLYPH",
          message: `Font ${element.fontId} has no glyph for ${fitted.glyph}`,
        },
      };
    }
    return {
      issue: {
        elementId: element.id,
        code: "FIT_OVERFLOW",
        message: `Text does not fit at the minimum size (needs ${fitted.sizePt.toFixed(2)} pt)`,
      },
    };
  }

  const sizeMm = ptToMm(fitted.sizePt);
  const widthMm = textWidthMm(font, text, fitted.sizePt, fitted.tracking);
  let textX = element.x;
  if (element.align === "centre") {
    textX = element.x + (element.w - widthMm) / 2;
  } else if (element.align === "right") {
    textX = element.x + element.w - widthMm;
  }

  const lineHeightMm = sizeMm * lineHeightEm(font);
  const lineTop = element.y + (element.h - lineHeightMm) / 2;
  const baselineMm = lineTop + sizeMm * (font.ascender / font.unitsPerEm);

  const pageX = textX + bleedMm;
  const pageBaseline = baselineMm + bleedMm;
  const commands = outlineTextCommands(
    font,
    text,
    pageX,
    pageBaseline,
    sizeMm,
    fitted.tracking,
  );
  const centre = {
    xMm: element.x + element.w / 2 + bleedMm,
    yMm: element.y + element.h / 2 + bleedMm,
  };
  const rotated = rotatePathCommands(commands, centre, element.rotation);

  return {
    item: {
      kind: "fill",
      commands: rotated,
      pathMm: commandsToPathData(rotated),
      colour: ink(element.colour, input.print.colourMode),
      elementId: element.id,
    },
  };
}

function layoutShape(
  element: ShapeElement,
  bleedMm: number,
  colourMode: "cmyk" | "mono",
): LaidOutPath {
  const xMm = element.x + bleedMm;
  const yMm = element.y + bleedMm;
  let commands: PathCommand[];
  let kind: "fill" | "stroke" = "fill";
  if (element.kind === "ellipse") {
    commands = ellipsePath(
      xMm + element.w / 2,
      yMm + element.h / 2,
      element.w / 2,
      element.h / 2,
    );
  } else if (element.kind === "line") {
    // Horizontal midline: a line element's box is its hit area, not a diagonal.
    commands = linePath(
      xMm,
      yMm + element.h / 2,
      xMm + element.w,
      yMm + element.h / 2,
    );
    kind = "stroke";
  } else {
    commands = rectPath(xMm, yMm, element.w, element.h);
  }

  const centre = {
    xMm: xMm + element.w / 2,
    yMm: yMm + element.h / 2,
  };
  const rotated = rotatePathCommands(commands, centre, element.rotation);
  return {
    kind,
    commands: rotated,
    pathMm: commandsToPathData(rotated),
    colour: ink(element.colour, colourMode),
    strokeWidthMm: kind === "stroke" ? Math.max(element.h, 0.2) : undefined,
    elementId: element.id,
  };
}

function layoutImage(element: ImageElement, bleedMm: number): LaidOutImage {
  return {
    kind: "image",
    elementId: element.id,
    assetId: element.assetId,
    xMm: element.x + bleedMm,
    yMm: element.y + bleedMm,
    wMm: element.w,
    hMm: element.h,
    rotation: element.rotation,
  };
}

/**
 * Single source of positioned shapes for preview, proof, print PDF and print PNG.
 * Origin of the draw list is the top-left of the page (trim plus bleed), y down, millimetres.
 */
export function layoutDesign(input: LayoutDesignInput): LayoutDesignResult {
  const bleedMm = input.print.bleedMm;
  const trimWidthMm = input.design.trim.w;
  const trimHeightMm = input.design.trim.h;
  const pageWidthMm = trimWidthMm + bleedMm * 2;
  const pageHeightMm = trimHeightMm + bleedMm * 2;
  const issues: LayoutIssue[] = [];
  const items: DrawItem[] = [];

  for (const element of input.design.elements) {
    if (element.type === "text") {
      const laid = layoutText(element, input, bleedMm);
      if ("issue" in laid) {
        issues.push(laid.issue);
      } else {
        items.push(laid.item);
      }
    } else if (element.type === "shape") {
      items.push(layoutShape(element, bleedMm, input.print.colourMode));
    } else {
      items.push(layoutImage(element, bleedMm));
    }
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  const backgroundColour = input.design.background.colour;
  const backgroundCommands = trimShapePath(
    input.design.trim.shape,
    0,
    0,
    pageWidthMm,
    pageHeightMm,
    input.design.trim.radius !== undefined
      ? input.design.trim.radius + bleedMm
      : undefined,
  );
  const background: LaidOutPath | null = backgroundColour
    ? {
        kind: "fill",
        commands: backgroundCommands,
        pathMm: commandsToPathData(backgroundCommands),
        colour:
          input.print.colourMode === "mono" ? "#FFFFFF" : backgroundColour,
      }
    : null;

  const trimCommands = trimShapePath(
    input.design.trim.shape,
    bleedMm,
    bleedMm,
    trimWidthMm,
    trimHeightMm,
    input.design.trim.radius,
  );
  const bleedCommands = trimShapePath(
    input.design.trim.shape,
    0,
    0,
    pageWidthMm,
    pageHeightMm,
    input.design.trim.radius !== undefined
      ? input.design.trim.radius + bleedMm
      : undefined,
  );

  return {
    ok: true,
    layout: {
      pageWidthMm,
      pageHeightMm,
      trimWidthMm,
      trimHeightMm,
      bleedMm,
      trimShape: input.design.trim.shape,
      trimRadiusMm: input.design.trim.radius,
      colourMode: input.print.colourMode,
      background,
      items,
      trimCommands,
      trimPathMm: commandsToPathData(trimCommands),
      bleedCommands,
      bleedPathMm: commandsToPathData(bleedCommands),
    },
  };
}
