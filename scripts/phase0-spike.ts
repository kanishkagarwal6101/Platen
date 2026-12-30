import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { renderPdfPreview } from "../src/server/rendering/pdf-preview";
import {
  PHASE0_PNG_H_PX,
  PHASE0_PNG_W_PX,
  renderPhase0Print,
} from "../src/server/rendering/phase0-print";

async function main() {
  const outDir = path.join(process.cwd(), "artifacts", "phase0");
  mkdirSync(outDir, { recursive: true });

  const print = await renderPhase0Print();
  const pdfPath = path.join(outDir, "race-number.pdf");
  const pngPath = path.join(outDir, "race-number.png");
  writeFileSync(pdfPath, print.pdfBytes);
  writeFileSync(pngPath, print.pngBytes);

  const loaded = await PDFDocument.load(print.pdfBytes);
  const page = loaded.getPage(0);
  const preview = await renderPdfPreview(print.pdfBytes);

  const previewPath = path.join(outDir, "race-number-preview.png");
  writeFileSync(previewPath, preview.pngBytes);

  const report = {
    pdfPath,
    pngPath,
    previewPath,
    elapsedMs: print.elapsedMs,
    pngWidthPx: print.pngWidthPx,
    pngHeightPx: print.pngHeightPx,
    expectedPng: { width: PHASE0_PNG_W_PX, height: PHASE0_PNG_H_PX },
    boxes: {
      media: page.getMediaBox(),
      bleed: page.getBleedBox(),
      trim: page.getTrimBox(),
    },
    preview: {
      widthPx: preview.widthPx,
      heightPx: preview.heightPx,
      pageCount: preview.pageCount,
    },
  };

  writeFileSync(
    path.join(outDir, "report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(JSON.stringify(report, null, 2));

  if (
    print.pngWidthPx !== PHASE0_PNG_W_PX ||
    print.pngHeightPx !== PHASE0_PNG_H_PX
  ) {
    throw new Error(
      `PNG size ${print.pngWidthPx}×${print.pngHeightPx} did not match ${PHASE0_PNG_W_PX}×${PHASE0_PNG_H_PX}`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
