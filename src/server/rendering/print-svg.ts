import type { DesignLayout, DrawItem } from "@/core/layout/layout-design";
import { mmToPx } from "@/core/units";

export type SvgRenderOptions = {
  dpi: number;
  cutLine?: boolean;
};

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function drawItemSvg(item: DrawItem): string {
  if (item.kind === "image") {
    // Image bytes are a Phase 4 upload concern. The box is reserved so layout stays shared.
    return "";
  }
  if (item.kind === "stroke") {
    const width = item.strokeWidthMm ?? 0.2;
    return `<path d="${item.pathMm}" fill="none" stroke="${escapeXml(item.colour)}" stroke-width="${width}"/>`;
  }
  return `<path d="${item.pathMm}" fill="${escapeXml(item.colour)}"/>`;
}

/** SVG of a layout in millimetre user units, sized in pixels at the product dpi. */
export function layoutToSvg(
  layout: DesignLayout,
  options: SvgRenderOptions,
): string {
  const widthPx = mmToPx(layout.pageWidthMm, options.dpi);
  const heightPx = mmToPx(layout.pageHeightMm, options.dpi);
  const parts: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${layout.pageWidthMm} ${layout.pageHeightMm}">`,
  ];
  // PNG rasters the rectangular page. White sheet first so ellipse/rounded corners are not empty pixels.
  parts.push(
    `<rect width="${layout.pageWidthMm}" height="${layout.pageHeightMm}" fill="#FFFFFF"/>`,
  );
  if (layout.background) {
    parts.push(
      `<path d="${layout.background.pathMm}" fill="${escapeXml(layout.background.colour)}"/>`,
    );
  }
  for (const item of layout.items) {
    parts.push(drawItemSvg(item));
  }
  if (options.cutLine) {
    parts.push(
      `<path d="${layout.trimPathMm}" fill="none" stroke="#FF00FF" stroke-width="0.1"/>`,
    );
  }
  parts.push("</svg>");
  return parts.join("");
}
