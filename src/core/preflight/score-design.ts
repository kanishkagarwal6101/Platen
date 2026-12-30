import type { FontMap } from "../fitting/glyph-font";
import { fitText } from "../fitting/fit-text";
import type { Design, DesignElement } from "../layout/design";
import type { ConstraintRules } from "../constraints/validate-design";
import { validateDesign } from "../constraints/validate-design";
import { MM_PER_INCH } from "../units";
import { contrastRatio } from "./contrast";

export type ImageAssetMeta = {
  widthPx: number;
  heightPx: number;
};

export type ScoreDeduction = {
  code: string;
  message: string;
  points: number;
  elementId?: string;
  blocker: boolean;
};

export type ReadinessScore = {
  score: number;
  blockers: ScoreDeduction[];
  deductions: ScoreDeduction[];
};

export type ScoreDesignInput = {
  design: Design;
  fonts: FontMap;
  rules: ConstraintRules & { dpi: number };
  assets?: Readonly<Record<string, ImageAssetMeta>>;
  placeholders?: Readonly<Record<string, string>>;
};

function printedDpi(
  asset: ImageAssetMeta,
  element: DesignElement,
): number {
  const widthIn = element.w / MM_PER_INCH;
  const heightIn = element.h / MM_PER_INCH;
  if (widthIn <= 0 || heightIn <= 0) {
    return 0;
  }
  return Math.min(asset.widthPx / widthIn, asset.heightPx / heightIn);
}

/**
 * SPEC §7.6 / D-4. Any blocker makes the score 0 and prevents a proof.
 */
export function scoreDesign(input: ScoreDesignInput): ReadinessScore {
  const blockers: ScoreDeduction[] = [];
  const deductions: ScoreDeduction[] = [];

  if (input.design.elements.length === 0) {
    blockers.push({
      code: "EMPTY_DESIGN",
      message: "Add text, a shape, or a logo before this can be proofed.",
      points: 100,
      blocker: true,
    });
  }

  const constraints = validateDesign(input.design, input.rules);
  if (!constraints.ok) {
    for (const issue of constraints.issues) {
      blockers.push({
        code: issue.code,
        message: issue.message,
        points: 100,
        elementId: issue.elementId,
        blocker: true,
      });
    }
  }

  const background = input.design.background.colour ?? "#FFFFFF";

  for (const element of input.design.elements) {
    if (element.type === "text") {
      const font = input.fonts[element.fontId];
      if (!font) {
        blockers.push({
          code: "UNKNOWN_FONT",
          message: `Unknown font ${element.fontId}.`,
          points: 100,
          elementId: element.id,
          blocker: true,
        });
        continue;
      }
      const fitted = fitText({
        text: element.text,
        font,
        boxWidthMm: element.w,
        boxHeightMm: element.h,
        minPt: element.fit.minPt,
        maxPt: element.fit.maxPt,
        tracking: element.fit.tracking,
        minTracking: element.fit.minTracking,
      });
      if (!fitted.ok) {
        blockers.push({
          code: fitted.code,
          message:
            fitted.code === "MISSING_GLYPH"
              ? `This font has no glyph for ${fitted.glyph}.`
              : "Text does not fit at the minimum size.",
          points: 100,
          elementId: element.id,
          blocker: true,
        });
        continue;
      }
      if (fitted.sizePt < 6) {
        deductions.push({
          code: "TEXT_SMALL",
          message: "Text is below 6 pt.",
          points: 15,
          elementId: element.id,
          blocker: false,
        });
      }
      if (contrastRatio(element.colour, background) < 3) {
        deductions.push({
          code: "LOW_CONTRAST",
          message: "Text contrast against the background is below 3:1.",
          points: 15,
          elementId: element.id,
          blocker: false,
        });
      }
      const placeholder = input.placeholders?.[element.id];
      if (placeholder !== undefined && element.text === placeholder) {
        deductions.push({
          code: "PLACEHOLDER_TEXT",
          message: "Template placeholder text has not been edited.",
          points: 20,
          elementId: element.id,
          blocker: false,
        });
      }
    }

    if (element.type === "image") {
      const asset = input.assets?.[element.assetId];
      if (!asset) {
        blockers.push({
          code: "MISSING_IMAGE",
          message: "This logo has no image data.",
          points: 100,
          elementId: element.id,
          blocker: true,
        });
        continue;
      }
      const dpi = printedDpi(asset, element);
      if (dpi < 150) {
        blockers.push({
          code: "IMAGE_DPI_LOW",
          message: `Image is ${Math.round(dpi)} dpi at printed size. Need at least 150.`,
          points: 100,
          elementId: element.id,
          blocker: true,
        });
      } else if (dpi < input.rules.dpi) {
        deductions.push({
          code: "IMAGE_DPI_SOFT",
          message: `Image is ${Math.round(dpi)} dpi; this product prints at ${input.rules.dpi} dpi.`,
          points: 20,
          elementId: element.id,
          blocker: false,
        });
      }
    }
  }

  if (blockers.length > 0) {
    return { score: 0, blockers, deductions };
  }

  const lost = deductions.reduce((sum, item) => sum + item.points, 0);
  return {
    score: Math.max(0, 100 - lost),
    blockers,
    deductions,
  };
}
