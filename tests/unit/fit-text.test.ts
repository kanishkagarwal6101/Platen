import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "opentype.js";
import { describe, expect, it } from "vitest";
import { glyphFontFromOpentype } from "@/core/fitting/opentype-font";
import { fitText } from "@/core/fitting/fit-text";

function loadJostBold() {
  const absolute = path.join(
    process.cwd(),
    "assets",
    "fonts",
    "jost",
    "Jost-700-Bold.ttf",
  );
  const buffer = readFileSync(absolute);
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  return glyphFontFromOpentype(parse(arrayBuffer));
}

const GOLDEN = {
  boxWidthMm: 180,
  boxHeightMm: 80,
  minPt: 60,
  maxPt: 400,
  tracking: 0,
  minTracking: -0.04,
};

describe("fitText SPEC §7.4 goldens", () => {
  const font = loadJostBold();

  it("fits 7 at 156.94 pt with tracking 0", () => {
    const result = fitText({ text: "7", font, ...GOLDEN });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.sizePt).toBeCloseTo(156.94, 1);
      expect(result.tracking).toBeCloseTo(0, 5);
    }
  });

  it("fits 1042 at 156.94 pt with tracking 0", () => {
    const result = fitText({ text: "1042", font, ...GOLDEN });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.sizePt).toBeCloseTo(156.94, 1);
      expect(result.tracking).toBeCloseTo(0, 5);
    }
  });

  it("fits ALEXANDRA at 86.83 pt with tracking −0.04", () => {
    const result = fitText({ text: "ALEXANDRA", font, ...GOLDEN });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.sizePt).toBeCloseTo(86.83, 1);
      expect(result.tracking).toBeCloseTo(-0.04, 5);
    }
  });

  it("returns FIT_OVERFLOW for the long Kolkata string", () => {
    const result = fitText({
      text: "MAXIMILIANA-ROSE THE FOURTH OF KOLKATA",
      font,
      ...GOLDEN,
    });
    expect(result.ok).toBe(false);
    if (!result.ok && result.code === "FIT_OVERFLOW") {
      expect(result.sizePt).toBeCloseTo(23.44, 1);
    } else {
      throw new Error("expected FIT_OVERFLOW");
    }
  });

  it("returns MISSING_GLYPH and names the character", () => {
    const result = fitText({ text: "7🙂", font, ...GOLDEN });
    expect(result).toEqual({
      ok: false,
      code: "MISSING_GLYPH",
      glyph: "🙂",
    });
  });
});
