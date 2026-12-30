import type { Font } from "opentype.js";

/**
 * opentype.js 2 already emits y-down coordinates, matching SVG and
 * pdf-lib `drawSvgPath`. Kerning stays off so preview and print agree.
 */
export function outlineTextPath(
  font: Font,
  text: string,
  x: number,
  baselineYDown: number,
  fontSize: number,
): string {
  return font
    .getPath(text, x, baselineYDown, fontSize, { kerning: false })
    .toPathData(2);
}
