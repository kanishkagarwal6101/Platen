import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { mmToPt } from "@/core/units";
import { renderPdfPreview } from "@/server/rendering/pdf-preview";
import {
  PHASE0_BLEED_MM,
  PHASE0_PAGE_H_MM,
  PHASE0_PAGE_W_MM,
  PHASE0_PNG_H_PX,
  PHASE0_PNG_W_PX,
  PHASE0_TRIM_H_MM,
  PHASE0_TRIM_W_MM,
  renderPhase0Print,
} from "@/server/rendering/phase0-print";

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint32(16),
    height: view.getUint32(20),
  };
}

describe("Phase 0 print spike", () => {
  it("writes TrimBox, BleedBox, outlined PDF, and a 300 dpi PNG", async () => {
    const result = await renderPhase0Print();
    expect(result.pngWidthPx).toBe(PHASE0_PNG_W_PX);
    expect(result.pngHeightPx).toBe(PHASE0_PNG_H_PX);
    expect(pngSize(result.pngBytes)).toEqual({
      width: PHASE0_PNG_W_PX,
      height: PHASE0_PNG_H_PX,
    });

    const pdf = await PDFDocument.load(result.pdfBytes);
    const page = pdf.getPage(0);
    const media = page.getMediaBox();
    const bleed = page.getBleedBox();
    const trim = page.getTrimBox();

    expect(media.width).toBeCloseTo(mmToPt(PHASE0_PAGE_W_MM), 2);
    expect(media.height).toBeCloseTo(mmToPt(PHASE0_PAGE_H_MM), 2);
    expect(bleed.width).toBeCloseTo(media.width, 2);
    expect(bleed.height).toBeCloseTo(media.height, 2);
    expect(trim.x).toBeCloseTo(mmToPt(PHASE0_BLEED_MM), 2);
    expect(trim.y).toBeCloseTo(mmToPt(PHASE0_BLEED_MM), 2);
    expect(trim.width).toBeCloseTo(mmToPt(PHASE0_TRIM_W_MM), 2);
    expect(trim.height).toBeCloseTo(mmToPt(PHASE0_TRIM_H_MM), 2);

    const preview = await renderPdfPreview(result.pdfBytes);
    expect(preview.pageCount).toBe(1);
    expect(preview.pngBytes.byteLength).toBeGreaterThan(100);
  });
});
