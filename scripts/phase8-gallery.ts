import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { GALLERY_SAMPLE_RENDERS } from "../src/server/gallery/sample-designs";
import { renderGallerySamplePng } from "../src/server/gallery/render-sample";

const outDir = path.join(process.cwd(), "public", "gallery");
mkdirSync(outDir, { recursive: true });

for (const sample of GALLERY_SAMPLE_RENDERS) {
  const png = renderGallerySamplePng(sample.design, sample.rules);
  const dest = path.join(outDir, sample.fileName);
  writeFileSync(dest, png);
  process.stdout.write(`${sample.fileName} ${png.byteLength} bytes\n`);
}
