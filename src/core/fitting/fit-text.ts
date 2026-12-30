import { mmToPt, ptToMm } from "../units";
import { lineHeightEm, type GlyphFont } from "./glyph-font";

export type FitTextInput = {
  text: string;
  font: GlyphFont;
  boxWidthMm: number;
  boxHeightMm: number;
  minPt: number;
  maxPt: number;
  tracking: number;
  minTracking: number;
};

export type FitTextSuccess = {
  ok: true;
  sizePt: number;
  tracking: number;
};

export type FitTextFailure =
  | {
      ok: false;
      code: "FIT_OVERFLOW";
      sizePt: number;
      tracking: number;
    }
  | {
      ok: false;
      code: "MISSING_GLYPH";
      glyph: string;
    };

export type FitTextResult = FitTextSuccess | FitTextFailure;

const FIT_EPSILON = 1e-6;

function charsOf(text: string): string[] {
  return [...text];
}

function measureEm(font: GlyphFont, chars: readonly string[]): number {
  let advanceEm = 0;
  for (const char of chars) {
    advanceEm += font.advanceWidthEm(char);
  }
  return advanceEm;
}

function widthPt(
  sizePt: number,
  advanceEm: number,
  tracking: number,
  charCount: number,
): number {
  const gaps = Math.max(charCount - 1, 0);
  return sizePt * (advanceEm + tracking * gaps);
}

/**
 * SPEC §7.4. Width at size s is s × (A + t × (n − 1)).
 * Line height is (ascender − descender) / unitsPerEm, which is what
 * produces the Jost Bold golden start size of 156.94 pt in an 80 mm box.
 */
export function fitText(input: FitTextInput): FitTextResult {
  const chars = charsOf(input.text);
  for (const char of chars) {
    if (!input.font.hasChar(char)) {
      return { ok: false, code: "MISSING_GLYPH", glyph: char };
    }
  }

  const boxWidthPt = mmToPt(input.boxWidthMm);
  const boxHeightPt = mmToPt(input.boxHeightMm);
  const heightLimitPt = boxHeightPt / lineHeightEm(input.font);
  const startPt = Math.min(input.maxPt, heightLimitPt);
  const advanceEm = measureEm(input.font, chars);
  const n = chars.length;

  const fits = (sizePt: number, tracking: number): boolean =>
    widthPt(sizePt, advanceEm, tracking, n) <= boxWidthPt + FIT_EPSILON;

  if (fits(startPt, input.tracking)) {
    return { ok: true, sizePt: startPt, tracking: input.tracking };
  }

  if (n > 1) {
    const neededTracking =
      (boxWidthPt / startPt - advanceEm) / (n - 1);
    if (
      neededTracking >= input.minTracking - FIT_EPSILON &&
      neededTracking <= input.tracking + FIT_EPSILON
    ) {
      return { ok: true, sizePt: startPt, tracking: neededTracking };
    }
  }

  const gaps = Math.max(n - 1, 0);
  const denom = advanceEm + input.minTracking * gaps;
  const shrunkPt = denom > 0 ? boxWidthPt / denom : startPt;

  if (shrunkPt + FIT_EPSILON < input.minPt) {
    return {
      ok: false,
      code: "FIT_OVERFLOW",
      sizePt: shrunkPt,
      tracking: input.minTracking,
    };
  }

  return {
    ok: true,
    sizePt: Math.min(shrunkPt, startPt),
    tracking: input.minTracking,
  };
}

export function textWidthMm(
  font: GlyphFont,
  text: string,
  sizePt: number,
  tracking: number,
): number {
  const chars = charsOf(text);
  const advanceEm = measureEm(font, chars);
  return ptToMm(widthPt(sizePt, advanceEm, tracking, chars.length));
}
