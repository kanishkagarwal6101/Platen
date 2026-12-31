import { createCanvas, loadImage } from "@napi-rs/canvas";
import { PDFDocument, degrees, rgb } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { Design } from "@/core/layout/design";
import { uploadDesign } from "@/core/layout/upload-design";
import { mmToPt } from "@/core/units";
import { renderPdfPreview } from "@/server/rendering/pdf-preview";
import { renderPrintFiles } from "@/server/rendering/print-engine";
import { measureArtwork, preparePrintImage } from "@/server/rendering/print-images";
import { renderProofPng } from "@/server/proofs/render-proof";

type Rgb = [number, number, number];
const RED: Rgb = [255, 0, 0];
const GREEN: Rgb = [0, 160, 0];
const BLUE: Rgb = [0, 0, 255];
const BLACK: Rgb = [0, 0, 0];

/** Four different corners, so any flip, turn or offset shows up as a wrong colour. */
function quadrantPng(widthPx: number, heightPx: number): Uint8Array {
  const canvas = createCanvas(widthPx, heightPx);
  const ctx = canvas.getContext("2d");
  const paint = ([r, g, b]: Rgb, x: number, y: number) => {
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect((x * widthPx) / 2, (y * heightPx) / 2, widthPx / 2, heightPx / 2);
  };
  paint(RED, 0, 0);
  paint(GREEN, 1, 0);
  paint(BLUE, 0, 1);
  paint(BLACK, 1, 1);
  return canvas.toBuffer("image/png");
}

async function quadrantPdf(wMm: number, hMm: number, rotate = 0): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const w = mmToPt(wMm);
  const h = mmToPt(hMm);
  const page = pdf.addPage([w, h]);
  const paint = ([r, g, b]: Rgb, x: number, y: number) =>
    page.drawRectangle({
      x: (x * w) / 2,
      y: y === 0 ? h / 2 : 0,
      width: w / 2,
      height: h / 2,
      color: rgb(r / 255, g / 255, b / 255),
    });
  paint(RED, 0, 0);
  paint(GREEN, 1, 0);
  paint(BLUE, 0, 1);
  paint(BLACK, 1, 1);
  page.setRotation(degrees(rotate));
  return pdf.save();
}

async function sampler(png: Uint8Array, pageWMm: number) {
  const image = await loadImage(Buffer.from(png));
  const canvas = createCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const scale = image.width / pageWMm;
  return (xMm: number, yMm: number): Rgb => {
    const data = ctx.getImageData(Math.round(xMm * scale), Math.round(yMm * scale), 1, 1).data;
    return [data[0] ?? -1, data[1] ?? -1, data[2] ?? -1];
  };
}

function close(actual: Rgb, expected: Rgb): boolean {
  return actual.every((value, index) => Math.abs(value - (expected[index] ?? 0)) <= 12);
}

const RULES = {
  bleedMm: 2,
  dpi: 300,
  colourMode: "cmyk" as const,
  mirror: false,
  cutLine: false,
};

function logoDesign(rotation: number): Design {
  return {
    schema: 1,
    trim: { w: 60, h: 40, shape: "rect" },
    background: { colour: "#FFFFFF" },
    elements: [
      {
        id: "logo",
        name: "Logo",
        type: "image",
        assetId: "logo-asset",
        x: 10,
        y: 8,
        w: 24,
        h: 12,
        rotation,
      },
    ],
  };
}

/** Where a point inside the unturned logo box ends up on the page, in mm. */
function onPage(
  design: Design,
  u: number,
  v: number,
  mirror: boolean,
): { x: number; y: number } {
  const box = design.elements[0];
  if (!box) {
    throw new Error("no element");
  }
  const angle = (box.rotation * Math.PI) / 180;
  const dx = (u - 0.5) * box.w;
  const dy = (v - 0.5) * box.h;
  const x = box.x + 2 + box.w / 2 + dx * Math.cos(angle) - dy * Math.sin(angle);
  const y = box.y + 2 + box.h / 2 + dx * Math.sin(angle) + dy * Math.cos(angle);
  return { x: mirror ? design.trim.w + 4 - x : x, y };
}

async function expectQuadrants(png: Uint8Array, design: Design, mirror: boolean) {
  const at = await sampler(png, design.trim.w + 4);
  for (const [u, v, colour] of [
    [0.25, 0.25, RED],
    [0.75, 0.25, GREEN],
    [0.25, 0.75, BLUE],
    [0.75, 0.75, BLACK],
  ] as const) {
    const point = onPage(design, u, v, mirror);
    const actual = at(point.x, point.y);
    expect(close(actual, colour), `(${u}, ${v}) was ${actual.join()}`).toBe(true);
  }
}

describe("images in print output", () => {
  const cases = [0, 30, 90, -135].flatMap((rotation) =>
    [false, true].map((mirror) => ({ rotation, mirror })),
  );

  it.each(cases)(
    "places a logo identically in the PDF and PNG (turn $rotation, mirror $mirror)",
    async ({ rotation, mirror }) => {
      const design = logoDesign(rotation);
      const image = await preparePrintImage({
        bytes: quadrantPng(480, 240),
        boxWMm: 24,
        boxHMm: 12,
        dpi: 300,
        colourMode: "cmyk",
      });
      const result = await renderPrintFiles({
        design,
        rules: { ...RULES, mirror },
        images: { "logo-asset": image },
      });
      await expectQuadrants(result.pngBytes, design, mirror);
      await expectQuadrants((await renderPdfPreview(result.pdfBytes, 3)).pngBytes, design, mirror);
    },
  );

  it.each([0, 90, 180, 270].flatMap((turn) => [false, true].map((mirror) => ({ turn, mirror }))))(
    "prints an uploaded PDF as vectors, honouring its page turn ($turn, mirror $mirror)",
    async ({ turn, mirror }) => {
      const sideways = turn % 180 !== 0;
      const bytes = await quadrantPdf(sideways ? 44 : 64, sideways ? 64 : 44, turn);
      const art = await measureArtwork(bytes);
      const design = uploadDesign({
        assetId: "art",
        trim: { w: 60, h: 40, shape: "rect" },
        bleedMm: 2,
        art,
      });
      const image = await preparePrintImage({
        bytes,
        boxWMm: 64,
        boxHMm: 44,
        dpi: 150,
        colourMode: "cmyk",
      });
      expect(image.vectorPdf).not.toBeNull();
      const result = await renderPrintFiles({
        design,
        rules: { ...RULES, mirror },
        images: { art: image },
      });
      const png = await sampler(result.pngBytes, 64);
      const pdf = await sampler((await renderPdfPreview(result.pdfBytes, 3)).pngBytes, 64);
      for (const [x, y] of [[10, 8], [54, 8], [10, 36], [54, 36]] as const) {
        expect(close(pdf(x, y), png(x, y)), `${x},${y}: ${pdf(x, y)} vs ${png(x, y)}`).toBe(true);
      }
      const topLeft = { 0: RED, 90: BLUE, 180: BLACK, 270: GREEN }[turn] ?? RED;
      expect(close(png(mirror ? 54 : 10, 8), topLeft)).toBe(true);
    },
  );

  it("shows the same artwork in the proof", async () => {
    const design = logoDesign(0);
    const image = await preparePrintImage({
      bytes: quadrantPng(480, 240),
      boxWMm: 24,
      boxHMm: 12,
      dpi: 192,
      colourMode: "cmyk",
    });
    const args = { design, bleedMm: 2, safeMm: 2, colourMode: "cmyk" as const };
    const proof = renderProofPng({ ...args, images: { "logo-asset": image } });
    await expectQuadrants(proof.pngBytes, design, false);
  });

  it("prints only black on mono products, in the PDF too", async () => {
    const design = logoDesign(0);
    const image = await preparePrintImage({
      bytes: await quadrantPdf(24, 12),
      boxWMm: 24,
      boxHMm: 12,
      dpi: 300,
      colourMode: "mono",
    });
    expect(image.vectorPdf).toBeNull();
    const result = await renderPrintFiles({
      design,
      rules: { ...RULES, colourMode: "mono" },
      images: { "logo-asset": image },
    });
    const at = await sampler((await renderPdfPreview(result.pdfBytes, 3)).pngBytes, 64);
    for (const [u, v] of [[0.25, 0.25], [0.75, 0.75]] as const) {
      const point = onPage(design, u, v, false);
      expect(at(point.x, point.y)).toEqual([0, 0, 0]);
    }
  });

  it("refuses to print when a logo's file is missing", async () => {
    await expect(renderPrintFiles({ design: logoDesign(0), rules: RULES })).rejects.toThrow(
      /no stored file/,
    );
  });

  it("does not empty the caller's file while reading it", async () => {
    const bytes = await quadrantPdf(24, 12);
    const before = bytes.byteLength;
    await measureArtwork(bytes);
    expect(bytes.byteLength).toBe(before);
  });
});
