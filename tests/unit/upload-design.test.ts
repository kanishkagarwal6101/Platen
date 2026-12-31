import { describe, expect, it } from "vitest";
import { uploadDesign } from "@/core/layout/upload-design";

const trim = { w: 210, h: 148, shape: "rect" as const };

function box(args: Omit<Parameters<typeof uploadDesign>[0], "assetId">) {
  const element = uploadDesign({ assetId: "a", ...args }).elements[0];
  return element && { x: element.x, y: element.y, w: element.w, h: element.h };
}

describe("uploaded artwork placement", () => {
  it("fills the bleed when the file includes it", () => {
    expect(box({ trim, bleedMm: 3, art: { kind: "physical", wMm: 216, hMm: 154 } })).toEqual({
      x: -3,
      y: -3,
      w: 216,
      h: 154,
    });
  });

  it("fills only the trim when the file has no bleed", () => {
    expect(box({ trim, bleedMm: 3, art: { kind: "proportions", w: 2100, h: 1480 } })).toEqual({
      x: 0,
      y: 0,
      w: 210,
      h: 148,
    });
  });

  it("uses the real page size to tell square files apart", () => {
    const square = { w: 50, h: 50, shape: "ellipse" as const };
    expect(box({ trim: square, bleedMm: 2, art: { kind: "physical", wMm: 54, hMm: 54 } })?.x).toBe(-2);
    expect(box({ trim: square, bleedMm: 2, art: { kind: "physical", wMm: 50, hMm: 50 } })?.x).toBe(0);
    // Pixels cannot say, and trim never crops.
    expect(box({ trim: square, bleedMm: 2, art: { kind: "proportions", w: 900, h: 900 } })?.x).toBe(0);
  });

  it("never stretches a file that is a different shape", () => {
    const placed = box({ trim, bleedMm: 3, art: { kind: "proportions", w: 100, h: 100 } });
    expect(placed?.w).toBeCloseTo(placed?.h ?? 0);
  });
});
