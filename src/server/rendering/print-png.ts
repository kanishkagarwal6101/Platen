import "server-only";

import { Resvg } from "@resvg/resvg-js";
import type { DesignLayout } from "@/core/layout/layout-design";
import type { PrintImages } from "@/server/rendering/print-images";
import { layoutToSvg } from "@/server/rendering/print-svg";

export function renderPrintPng(
  layout: DesignLayout,
  dpi: number,
  images?: PrintImages,
): { pngBytes: Uint8Array; widthPx: number; heightPx: number } {
  const svg = layoutToSvg(layout, { dpi, cutLine: false, images });
  const resvg = new Resvg(svg, {
    font: { loadSystemFonts: false },
  });
  const rendered = resvg.render();
  return {
    pngBytes: rendered.asPng(),
    widthPx: rendered.width,
    heightPx: rendered.height,
  };
}
