import "server-only";

import { createCanvas, loadImage } from "@napi-rs/canvas";
import type { Design } from "@/core/layout/design";
import { contactSheetPicks } from "@/core/csv/contact-sheet";
import type { IncludedCsvRow } from "@/core/csv/validate";
import type { PrintImages } from "@/server/rendering/print-images";
import { renderProofPng } from "@/server/proofs/render-proof";

const THUMB_WIDTH_PX = 280;
const LABEL_PX = 28;
const GAP_PX = 16;
const PAD_PX = 20;

export async function renderContactSheetPng(args: {
  design: Design;
  rows: readonly IncludedCsvRow[];
  fields: readonly string[];
  bleedMm: number;
  safeMm: number;
  colourMode: "cmyk" | "mono";
  images?: PrintImages;
}): Promise<{ pngBytes: Uint8Array; picks: ReturnType<typeof contactSheetPicks> }> {
  const picks = contactSheetPicks(args.rows, args.fields);
  const thumbs: { label: string; png: Uint8Array }[] = [];

  for (const pick of picks) {
    const row = args.rows.find((item) => item.rowNo === pick.rowNo);
    if (!row) {
      continue;
    }
    const rendered = renderProofPng({
      design: args.design,
      bleedMm: args.bleedMm,
      safeMm: args.safeMm,
      colourMode: args.colourMode,
      fields: row.values,
      images: args.images,
    });
    const reason =
      pick.reason === "longest" && pick.field
        ? `longest ${pick.field}`
        : pick.reason;
    thumbs.push({
      label: `Row ${row.rowNo} · ${reason}`,
      png: rendered.pngBytes,
    });
  }

  if (thumbs.length === 0) {
    const fallback = renderProofPng({
      design: args.design,
      bleedMm: args.bleedMm,
      safeMm: args.safeMm,
      colourMode: args.colourMode,
      images: args.images,
    });
    return { pngBytes: fallback.pngBytes, picks };
  }

  const images = await Promise.all(thumbs.map((thumb) => loadImage(thumb.png)));
  const first = images[0];
  if (!first) {
    throw new Error("Contact sheet has no images.");
  }
  const scale = THUMB_WIDTH_PX / first.width;
  const thumbHeight = Math.round(first.height * scale);
  const columns = Math.min(3, thumbs.length);
  const rows = Math.ceil(thumbs.length / columns);
  const width = PAD_PX * 2 + columns * THUMB_WIDTH_PX + (columns - 1) * GAP_PX;
  const height =
    PAD_PX * 2 + rows * (thumbHeight + LABEL_PX) + (rows - 1) * GAP_PX;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#EEF0EF";
  ctx.fillRect(0, 0, width, height);
  ctx.font = "14px sans-serif";
  ctx.fillStyle = "#16191A";

  thumbs.forEach((thumb, index) => {
    const image = images[index];
    if (!image) {
      return;
    }
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = PAD_PX + col * (THUMB_WIDTH_PX + GAP_PX);
    const y = PAD_PX + row * (thumbHeight + LABEL_PX + GAP_PX);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y, THUMB_WIDTH_PX, thumbHeight);
    ctx.drawImage(image, x, y, THUMB_WIDTH_PX, thumbHeight);
    ctx.fillStyle = "#16191A";
    ctx.fillText(thumb.label, x, y + thumbHeight + 18);
  });

  return { pngBytes: canvas.toBuffer("image/png"), picks };
}
