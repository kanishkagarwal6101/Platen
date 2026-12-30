import { parse } from "opentype.js";
import { glyphFontFromOpentype } from "@/core/fitting/opentype-font";
import type { FontMap } from "@/core/fitting/glyph-font";
import { FONT_FILES } from "@/core/fonts/catalogue";

export async function loadBrowserFontMap(): Promise<FontMap> {
  const entries = await Promise.all(
    Object.keys(FONT_FILES).map(async (fontId) => {
      const response = await fetch(`/api/v1/fonts/${fontId}`);
      if (!response.ok) {
        throw new Error(`Could not load font ${fontId}`);
      }
      const buffer = await response.arrayBuffer();
      return [fontId, glyphFontFromOpentype(parse(buffer))] as const;
    }),
  );
  return Object.fromEntries(entries);
}
