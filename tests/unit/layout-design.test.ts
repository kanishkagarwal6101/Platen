import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "opentype.js";
import { describe, expect, it } from "vitest";
import { glyphFontFromOpentype } from "@/core/fitting/opentype-font";
import { parseDesign } from "@/core/layout/design";
import { layoutDesign } from "@/core/layout/layout-design";
import { mirrorLayout } from "@/core/layout/mirror-layout";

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
};

const raceDesign = parseDesign({
  schema: 1,
  trim: { w: 210, h: 148, shape: "rect" },
  background: { colour: "#FFFFFF" },
  elements: [
    {
      id: "number",
      name: "Number",
      type: "text",
      text: "1042",
      field: "number",
      x: 15,
      y: 34,
      w: 180,
      h: 80,
      rotation: 0,
      fontId: "jost-bold",
      colour: "#16191A",
      align: "centre",
      fit: { minPt: 60, maxPt: 400, tracking: 0, minTracking: -0.04 },
    },
  ],
});

describe("layoutDesign", () => {
  it("sizes the page to trim plus bleed and outlines text", () => {
    const result = layoutDesign({
      design: raceDesign,
      fonts,
      print: { bleedMm: 3, colourMode: "cmyk" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.layout.pageWidthMm).toBe(216);
    expect(result.layout.pageHeightMm).toBe(154);
    expect(result.layout.background?.pathMm.length).toBeGreaterThan(0);
    const text = result.layout.items[0];
    expect(text?.kind).toBe("fill");
    if (text && text.kind === "fill") {
      expect(text.pathMm.startsWith("M")).toBe(true);
      expect(text.elementId).toBe("number");
    }
  });

  it("substitutes a CSV field without a second layout path", () => {
    const result = layoutDesign({
      design: raceDesign,
      fonts,
      print: { bleedMm: 3, colourMode: "cmyk" },
      fields: { number: "7" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const text = result.layout.items[0];
    expect(text && text.kind !== "image" ? text.pathMm.length : 0).toBeGreaterThan(
      10,
    );
  });

  it("refuses FIT_OVERFLOW instead of clipping", () => {
    const overflow = parseDesign({
      ...raceDesign,
      elements: [
        {
          ...raceDesign.elements[0],
          text: "MAXIMILIANA-ROSE THE FOURTH OF KOLKATA",
        },
      ],
    });
    const result = layoutDesign({
      design: overflow,
      fonts,
      print: { bleedMm: 3, colourMode: "cmyk" },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0]?.code).toBe("FIT_OVERFLOW");
    }
  });

  it("mirrors production geometry across the page", () => {
    const result = layoutDesign({
      design: raceDesign,
      fonts,
      print: { bleedMm: 3, colourMode: "cmyk" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const mirrored = mirrorLayout(result.layout);
    const original = result.layout.items[0];
    const flipped = mirrored.items[0];
    expect(original && original.kind !== "image").toBe(true);
    expect(flipped && flipped.kind !== "image").toBe(true);
    if (
      original &&
      flipped &&
      original.kind !== "image" &&
      flipped.kind !== "image"
    ) {
      const firstX = original.commands.find((command) => command.type === "M");
      const mirroredX = flipped.commands.find((command) => command.type === "M");
      expect(firstX && firstX.type === "M" ? firstX.x : 0).toBeGreaterThan(0);
      if (
        firstX &&
        mirroredX &&
        firstX.type === "M" &&
        mirroredX.type === "M"
      ) {
        expect(mirroredX.x).toBeCloseTo(result.layout.pageWidthMm - firstX.x, 5);
      }
    }
  });
});
