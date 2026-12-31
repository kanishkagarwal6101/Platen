import type { DesignLayout, DrawItem } from "@/core/layout/layout-design";
import { mmToPx } from "@/core/units";
import { imageFor, type PrintImages } from "@/server/rendering/print-images";

export type SvgRenderOptions = {
  dpi: number;
  cutLine?: boolean;
  images?: PrintImages;
};

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function drawItemSvg(item: DrawItem, images: PrintImages | undefined): string {
  if (item.kind === "image") {
    const image = imageFor(images, item.assetId);
    const href = `data:${image.mime};base64,${Buffer.from(image.bytes).toString("base64")}`;
    const centreX = item.xMm + item.wMm / 2;
    const centreY = item.yMm + item.hMm / 2;
    return (
      `<g transform="translate(${centreX} ${centreY}) rotate(${item.rotation})${item.flipX ? " scale(-1 1)" : ""}">` +
      `<image x="${-item.wMm / 2}" y="${-item.hMm / 2}" width="${item.wMm}" height="${item.hMm}" preserveAspectRatio="none" href="${href}"/></g>`
    );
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
    parts.push(drawItemSvg(item, options.images));
  }
  if (options.cutLine) {
    parts.push(
      `<path d="${layout.trimPathMm}" fill="none" stroke="#FF00FF" stroke-width="0.1"/>`,
    );
  }
  parts.push("</svg>");
  return parts.join("");
}
