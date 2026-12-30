import { describe, expect, it } from "vitest";
import { detectUploadKind, readPngSize } from "@/core/preflight/magic";
import { sanitiseSvg, svgLooksSafe } from "@/core/preflight/svg-sanitise";
import {
  aspectWithinOnePercent,
  matchesTrimOrBleed,
} from "@/core/preflight/upload-checks";

describe("upload preflight", () => {
  it("detects PDF, PNG, and SVG from bytes, not names", () => {
    expect(detectUploadKind(new TextEncoder().encode("%PDF-1.7"))).toBe("pdf");
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48,
      0x44, 0x52, 0, 0, 0, 10, 0, 0, 0, 20,
    ]);
    expect(detectUploadKind(png)).toBe("png");
    expect(readPngSize(png)).toEqual({ widthPx: 10, heightPx: 20 });
    expect(
      detectUploadKind(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>")),
    ).toBe("svg");
  });

  it("treats non-PDF Illustrator bytes as a manual staff proof", () => {
    expect(
      detectUploadKind(new TextEncoder().encode("%!PS-Adobe-3.0\n%%Creator: Adobe Illustrator")),
    ).toBe("ai-manual");
  });

  it("accepts aspect ratios within 1% of trim or bleed", () => {
    expect(
      aspectWithinOnePercent({ wMm: 210, hMm: 148 }, { wMm: 210, hMm: 148 }),
    ).toBe(true);
    expect(
      matchesTrimOrBleed(
        { wMm: 216, hMm: 154 },
        { wMm: 210, hMm: 148 },
        3,
      ),
    ).toBe(true);
    expect(
      matchesTrimOrBleed(
        { wMm: 100, hMm: 100 },
        { wMm: 210, hMm: 148 },
        3,
      ),
    ).toBe(false);
  });

  it("strips scripts and event handlers from SVG", () => {
    const dirty =
      '<svg><script>alert(1)</script><rect onclick="steal()" width="10" height="10"/></svg>';
    const clean = sanitiseSvg(dirty);
    expect(svgLooksSafe(clean)).toBe(true);
    expect(clean).not.toContain("script");
    expect(clean).not.toContain("onclick");
  });
});
