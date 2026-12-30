import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "opentype.js";
import { describe, expect, it } from "vitest";
import { glyphFontFromOpentype } from "@/core/fitting/opentype-font";
import { parseDesign } from "@/core/layout/design";
import { scoreDesign } from "@/core/preflight/score-design";

function loadFont(relative: string) {
  const absolute = path.join(process.cwd(), "assets", "fonts", relative);
  const buffer = readFileSync(absolute);
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  return glyphFontFromOpentype(parse(arrayBuffer));
}

const fonts = {
  "jost-bold": loadFont("jost/Jost-700-Bold.ttf"),
  "ibm-plex-sans": loadFont("ibm-plex-sans/IBMPlexSans-Regular.ttf"),
};

const rules = { safeMm: 8, keepouts: [], dpi: 300 };

function designWith(elements: unknown[], background = "#FFFFFF") {
  return parseDesign({
    schema: 1,
    trim: { w: 210, h: 148, shape: "rect" },
    background: { colour: background },
    elements,
  });
}

const number = {
  id: "number",
  name: "Number",
  type: "text",
  text: "1042",
  x: 20,
  y: 34,
  w: 170,
  h: 80,
  rotation: 0,
  fontId: "jost-bold",
  colour: "#16191A",
  align: "centre",
  fit: { minPt: 60, maxPt: 400, tracking: 0, minTracking: -0.04 },
};

describe("scoreDesign SPEC §7.6", () => {
  it("scores an empty design as 0", () => {
    const result = scoreDesign({
      design: designWith([]),
      fonts,
      rules,
    });
    expect(result.score).toBe(0);
    expect(result.blockers[0]?.code).toBe("EMPTY_DESIGN");
  });

  it("blocks FIT_OVERFLOW", () => {
    const result = scoreDesign({
      design: designWith([
        {
          ...number,
          text: "MAXIMILIANA-ROSE THE FOURTH OF KOLKATA",
          w: 180,
          h: 80,
        },
      ]),
      fonts,
      rules,
    });
    expect(result.score).toBe(0);
    expect(result.blockers.some((item) => item.code === "FIT_OVERFLOW")).toBe(
      true,
    );
  });

  it("blocks an image below 150 dpi", () => {
    const result = scoreDesign({
      design: designWith([
        {
          id: "logo",
          name: "Logo",
          type: "image",
          assetId: "logo-1",
          x: 20,
          y: 20,
          w: 50,
          h: 50,
          rotation: 0,
        },
      ]),
      fonts,
      rules,
      assets: { "logo-1": { widthPx: 40, heightPx: 40 } },
    });
    expect(result.score).toBe(0);
    expect(result.blockers.some((item) => item.code === "IMAGE_DPI_LOW")).toBe(
      true,
    );
  });

  it("deducts for unedited placeholder text", () => {
    const result = scoreDesign({
      design: designWith([number]),
      fonts,
      rules,
      placeholders: { number: "1042" },
    });
    expect(result.score).toBe(80);
    expect(result.deductions[0]?.code).toBe("PLACEHOLDER_TEXT");
  });

  it("returns 100 when nothing is wrong", () => {
    const result = scoreDesign({
      design: designWith([{ ...number, text: "88" }]),
      fonts,
      rules,
    });
    expect(result.score).toBe(100);
    expect(result.blockers).toHaveLength(0);
  });
});
