import { describe, expect, it } from "vitest";
import { parseDesign } from "@/core/layout/design";
import { validateDesign } from "@/core/constraints/validate-design";
import { clampElementPose, fitDesignToTrim } from "@/core/constraints/fit-element";
import { applyTemplate } from "@/core/layout/apply-template";
import { SEED_TEMPLATES } from "@/core/layout/seed-templates";

const raceRules = {
  safeMm: 8,
  keepouts: [
    { anchor: "tl" as const, dx: 6, dy: 6, w: 10, h: 10 },
    { anchor: "tr" as const, dx: 6, dy: 6, w: 10, h: 10 },
    { anchor: "bl" as const, dx: 6, dy: 6, w: 10, h: 10 },
    { anchor: "br" as const, dx: 6, dy: 6, w: 10, h: 10 },
  ],
};

function raceDesign(element: Record<string, unknown>) {
  return parseDesign({
    schema: 1,
    trim: { w: 210, h: 148, shape: "rect" },
    background: { colour: "#FFFFFF" },
    elements: [element],
  });
}

const baseText = {
  id: "number",
  name: "Number",
  type: "text",
  text: "7",
  fontId: "jost-bold",
  colour: "#16191A",
  align: "centre",
  fit: { minPt: 60, maxPt: 400, tracking: 0, minTracking: -0.04 },
  rotation: 0,
};

describe("validateDesign", () => {
  it("accepts a box fully inside the safe area", () => {
    const result = validateDesign(
      raceDesign({ ...baseText, x: 20, y: 30, w: 170, h: 80 }),
      raceRules,
    );
    expect(result.ok).toBe(true);
  });

  it("refuses an element whose corner leaves the safe area", () => {
    const result = validateDesign(
      raceDesign({ ...baseText, x: 2, y: 30, w: 40, h: 20 }),
      raceRules,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0]?.elementId).toBe("number");
      expect(result.issues[0]?.code).toBe("OUTSIDE_SAFE");
    }
  });

  it("refuses a rotated corner outside the safe area", () => {
    const result = validateDesign(
      raceDesign({
        ...baseText,
        x: 12,
        y: 12,
        w: 40,
        h: 20,
        rotation: 45,
      }),
      raceRules,
    );
    expect(result.ok).toBe(false);
  });

  it("refuses an element on a pin-hole keep-out", () => {
    const result = validateDesign(
      raceDesign({ ...baseText, x: 8, y: 8, w: 20, h: 20 }),
      raceRules,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((issue) => issue.code === "ON_KEEPOUT")).toBe(
        true,
      );
    }
  });

  it("uses the ellipse equation for elliptical trims", () => {
    const design = parseDesign({
      schema: 1,
      trim: { w: 50, h: 50, shape: "ellipse" },
      background: { colour: "#FFFFFF" },
      elements: [
        {
          ...baseText,
          x: 2,
          y: 2,
          w: 10,
          h: 10,
          fit: { minPt: 6, maxPt: 14, tracking: 0, minTracking: -0.04 },
        },
      ],
    });
    const result = validateDesign(design, { safeMm: 2, keepouts: [] });
    expect(result.ok).toBe(false);
  });
});

describe("clamp and fit", () => {
  it("stops a drag at the last valid position", () => {
    const previous = raceDesign({
      ...baseText,
      x: 20,
      y: 30,
      w: 40,
      h: 20,
    }).elements[0];
    const proposed = raceDesign({
      ...baseText,
      x: 0,
      y: 30,
      w: 40,
      h: 20,
    }).elements[0];
    if (!previous || !proposed) {
      throw new Error("missing element");
    }
    const clamped = clampElementPose(
      previous,
      proposed,
      { w: 210, h: 148, shape: "rect" },
      raceRules,
    );
    expect(clamped.x).toBeGreaterThan(previous.x - 20);
    const check = validateDesign(
      raceDesign({ ...baseText, ...clamped }),
      raceRules,
    );
    expect(check.ok).toBe(true);
  });

  it("scales elements that no longer fit a smaller trim", () => {
    const design = raceDesign({
      ...baseText,
      x: 20,
      y: 30,
      w: 170,
      h: 80,
    });
    const fitted = fitDesignToTrim(
      design,
      { w: 100, h: 100, shape: "rect" },
      raceRules,
    );
    expect(fitted.scaledIds).toContain("number");
    expect(validateDesign(fitted.design, raceRules).ok).toBe(true);
  });
});

describe("applyTemplate", () => {
  it("converts safe-area fractions into millimetres", () => {
    const template = SEED_TEMPLATES.find((row) => row.name === "Classic bib");
    if (!template) {
      throw new Error("missing template");
    }
    const design = applyTemplate(
      template.design,
      { w: 210, h: 148, shape: "rect" },
      8,
    );
    const number = design.elements.find((element) => element.id === "number");
    expect(number?.x).toBeCloseTo(8 + 0.1 * 194, 5);
    expect(validateDesign(design, raceRules).ok).toBe(true);
  });
});
