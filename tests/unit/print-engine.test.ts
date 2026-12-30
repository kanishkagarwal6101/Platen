import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { mmToPt, mmToPx } from "@/core/units";
import { renderPdfPreview } from "@/server/rendering/pdf-preview";
import { renderPrintFiles } from "@/server/rendering/print-engine";
import {
  SAMPLE_LABEL_DESIGN,
  SAMPLE_LABEL_RULES,
  SAMPLE_RACE_DESIGN,
  SAMPLE_RACE_RULES,
  SAMPLE_STAMP_DESIGN,
  SAMPLE_STAMP_RULES,
} from "@/server/rendering/sample-designs";

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint32(16),
    height: view.getUint32(20),
  };
}

describe("print engine", () => {
  it("writes race-number TrimBox, BleedBox and a 300 dpi PNG", async () => {
    const result = await renderPrintFiles({
      design: SAMPLE_RACE_DESIGN,
      rules: SAMPLE_RACE_RULES,
      names: {
        orderNumber: "DH26-00042",
        productCode: "RACE-NUMBERS",
        approvalDate: new Date("2026-12-30T12:00:00Z"),
        jobNo: 1,
      },
    });

    expect(result.pngWidthPx).toBe(mmToPx(216, 300));
    expect(result.pngHeightPx).toBe(mmToPx(154, 300));
    expect(pngSize(result.pngBytes)).toEqual({
      width: 2551,
      height: 1819,
    });
    expect(result.pdfFilename).toBe(
      "DH26-00042_RACE-NUMBERS_20261230_J1-PRINT.pdf",
    );

    const pdf = await PDFDocument.load(result.pdfBytes);
    const page = pdf.getPage(0);
    const media = page.getMediaBox();
    const bleed = page.getBleedBox();
    const trim = page.getTrimBox();

    expect(media.width).toBeCloseTo(mmToPt(216), 2);
    expect(media.height).toBeCloseTo(mmToPt(154), 2);
    expect(bleed.width).toBeCloseTo(media.width, 2);
    expect(bleed.height).toBeCloseTo(media.height, 2);
    expect(trim.x).toBeCloseTo(mmToPt(3), 2);
    expect(trim.y).toBeCloseTo(mmToPt(3), 2);
    expect(trim.width).toBeCloseTo(mmToPt(210), 2);
    expect(trim.height).toBeCloseTo(mmToPt(148), 2);

    const preview = await renderPdfPreview(result.pdfBytes);
    expect(preview.pageCount).toBe(1);
    expect(preview.pngBytes.byteLength).toBeGreaterThan(100);
  });

  it("mirrors stamp production files and uses 600 dpi", async () => {
    const result = await renderPrintFiles({
      design: SAMPLE_STAMP_DESIGN,
      rules: SAMPLE_STAMP_RULES,
    });
    expect(result.pngWidthPx).toBe(mmToPx(60, 600));
    expect(result.pngHeightPx).toBe(mmToPx(40, 600));

    const pdf = await PDFDocument.load(result.pdfBytes);
    const page = pdf.getPage(0);
    expect(page.getTrimBox().x).toBeCloseTo(0, 2);
    expect(page.getTrimBox().width).toBeCloseTo(mmToPt(60), 2);
  });

  it("adds a cut line on label PDFs without changing page boxes", async () => {
    const result = await renderPrintFiles({
      design: SAMPLE_LABEL_DESIGN,
      rules: SAMPLE_LABEL_RULES,
    });
    const pdf = await PDFDocument.load(result.pdfBytes);
    const page = pdf.getPage(0);
    expect(page.getMediaBox().width).toBeCloseTo(mmToPt(54), 2);
    expect(page.getTrimBox().x).toBeCloseTo(mmToPt(2), 2);
    expect(result.pngWidthPx).toBe(mmToPx(54, 300));
    expect(result.pngHeightPx).toBe(mmToPx(54, 300));
  });

  it("keeps 007 in a CSV row filename and substitutes the field", async () => {
    const result = await renderPrintFiles({
      design: SAMPLE_RACE_DESIGN,
      rules: SAMPLE_RACE_RULES,
      fields: { number: "007" },
      names: {
        orderNumber: "DH26-00042",
        productCode: "RACE-NUMBERS",
        approvalDate: new Date("2026-12-30T12:00:00Z"),
        jobNo: 1,
        rowNo: 1,
        firstMappedValue: "007",
      },
    });
    expect(result.pdfFilename).toBe(
      "DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-007.pdf",
    );
    expect(result.pngFilename).toBe(
      "DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-007.png",
    );
  });
});
