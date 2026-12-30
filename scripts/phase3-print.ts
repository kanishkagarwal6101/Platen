import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { renderPrintFiles } from "../src/server/rendering/print-engine";
import {
  SAMPLE_LABEL_DESIGN,
  SAMPLE_LABEL_RULES,
  SAMPLE_RACE_DESIGN,
  SAMPLE_RACE_RULES,
  SAMPLE_STAMP_DESIGN,
  SAMPLE_STAMP_RULES,
} from "../src/server/rendering/sample-designs";

async function writeSample(
  outDir: string,
  name: string,
  design: typeof SAMPLE_RACE_DESIGN,
  rules: typeof SAMPLE_RACE_RULES,
  productCode: string,
) {
  const result = await renderPrintFiles({
    design,
    rules,
    names: {
      orderNumber: "DH26-00042",
      productCode,
      approvalDate: new Date("2026-12-30T12:00:00Z"),
      jobNo: 1,
    },
  });
  const pdfName = result.pdfFilename ?? `${name}.pdf`;
  const pngName = result.pngFilename ?? `${name}.png`;
  writeFileSync(path.join(outDir, pdfName), result.pdfBytes);
  writeFileSync(path.join(outDir, pngName), result.pngBytes);

  const loaded = await PDFDocument.load(result.pdfBytes);
  const page = loaded.getPage(0);
  return {
    name,
    pdfName,
    pngName,
    pngWidthPx: result.pngWidthPx,
    pngHeightPx: result.pngHeightPx,
    elapsedMs: result.elapsedMs,
    boxes: {
      media: page.getMediaBox(),
      bleed: page.getBleedBox(),
      trim: page.getTrimBox(),
    },
  };
}

async function main() {
  const outDir = path.join(process.cwd(), "artifacts", "phase3");
  mkdirSync(outDir, { recursive: true });

  const report = {
    race: await writeSample(
      outDir,
      "race",
      SAMPLE_RACE_DESIGN,
      SAMPLE_RACE_RULES,
      "RACE-NUMBERS",
    ),
    stamp: await writeSample(
      outDir,
      "stamp",
      SAMPLE_STAMP_DESIGN,
      SAMPLE_STAMP_RULES,
      "STAMPS",
    ),
    label: await writeSample(
      outDir,
      "label",
      SAMPLE_LABEL_DESIGN,
      SAMPLE_LABEL_RULES,
      "LABELS",
    ),
  };

  writeFileSync(
    path.join(outDir, "report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
