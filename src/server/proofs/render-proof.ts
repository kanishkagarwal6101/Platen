import "server-only";

import { Resvg } from "@resvg/resvg-js";
import type { Design } from "@/core/layout/design";
import { layoutDesign } from "@/core/layout/layout-design";
import { fontFilePath, loadFontMap } from "@/server/fonts";
import type { PrintImages } from "@/server/rendering/print-images";
import { layoutToSvg } from "@/server/rendering/print-svg";

const PROOF_DPI = 96;

function fontIdsFromDesign(design: Design): string[] {
  const ids = new Set<string>();
  for (const element of design.elements) {
    if (element.type === "text") {
      ids.add(element.fontId);
    }
  }
  return [...ids];
}

function withProofMarks(
  svg: string,
  pageWidthMm: number,
  pageHeightMm: number,
  options: { trim: boolean; bleed: boolean; safe: boolean; safeMm: number; bleedMm: number },
): string {
  const marks: string[] = [];
  if (options.bleed) {
    marks.push(
      `<rect x="0.2" y="0.2" width="${pageWidthMm - 0.4}" height="${pageHeightMm - 0.4}" fill="none" stroke="#BF3608" stroke-width="0.3" stroke-dasharray="2 1"/>`,
    );
  }
  if (options.trim) {
    marks.push(
      `<rect x="${options.bleedMm}" y="${options.bleedMm}" width="${pageWidthMm - options.bleedMm * 2}" height="${pageHeightMm - options.bleedMm * 2}" fill="none" stroke="#16191A" stroke-width="0.25"/>`,
    );
  }
  if (options.safe) {
    const inset = options.bleedMm + options.safeMm;
    marks.push(
      `<rect x="${inset}" y="${inset}" width="${pageWidthMm - inset * 2}" height="${pageHeightMm - inset * 2}" fill="none" stroke="#1F6B4A" stroke-width="0.25" stroke-dasharray="1.5 1"/>`,
    );
  }
  const cx = pageWidthMm / 2;
  const cy = pageHeightMm / 2;
  marks.push(
    `<text x="${cx}" y="${cy}" text-anchor="middle" fill="#BF3608" fill-opacity="0.35" font-family="Jost" font-size="${Math.max(pageWidthMm, pageHeightMm) / 6}" transform="rotate(-28 ${cx} ${cy})">PROOF</text>`,
  );
  return svg.replace("</svg>", `${marks.join("")}</svg>`);
}

export function renderProofPng(args: {
  design: Design;
  bleedMm: number;
  safeMm: number;
  colourMode: "cmyk" | "mono";
  trim?: boolean;
  bleed?: boolean;
  safe?: boolean;
  fields?: Readonly<Record<string, string>>;
  images?: PrintImages;
}): { pngBytes: Uint8Array; widthPx: number; heightPx: number } {
  const laid = layoutDesign({
    design: args.design,
    fonts: loadFontMap(fontIdsFromDesign(args.design)),
    print: { bleedMm: args.bleedMm, colourMode: args.colourMode },
    fields: args.fields,
  });
  if (!laid.ok) {
    throw new Error(laid.issues[0]?.message ?? "Could not lay out the proof.");
  }
  const svg = withProofMarks(
    layoutToSvg(laid.layout, { dpi: PROOF_DPI, cutLine: false, images: args.images }),
    laid.layout.pageWidthMm,
    laid.layout.pageHeightMm,
    {
      trim: args.trim !== false,
      bleed: args.bleed !== false,
      safe: args.safe !== false,
      safeMm: args.safeMm,
      bleedMm: args.bleedMm,
    },
  );
  const rendered = new Resvg(svg, {
    font: {
      loadSystemFonts: false,
      fontFiles: [fontFilePath("jost", "Jost-700-Bold.ttf")],
      defaultFontFamily: "Jost",
    },
  }).render();
  return {
    pngBytes: rendered.asPng(),
    widthPx: rendered.width,
    heightPx: rendered.height,
  };
}
