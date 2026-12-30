import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { parse, type Font } from "opentype.js";
import { glyphFontFromOpentype } from "@/core/fitting/opentype-font";
import type { FontMap, GlyphFont } from "@/core/fitting/glyph-font";
import { FONT_FILES } from "@/server/font-catalogue";

const cache = new Map<string, Font>();

export function fontFilePath(...segments: string[]): string {
  return path.join(process.cwd(), "assets", "fonts", ...segments);
}

export function loadFont(relativePath: string): Font {
  const cached = cache.get(relativePath);
  if (cached) {
    return cached;
  }
  const absolute = fontFilePath(relativePath);
  const buffer = readFileSync(absolute);
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  const font = parse(arrayBuffer);
  cache.set(relativePath, font);
  return font;
}

/** SPEC §7.4 golden values use Jost Bold. */
export function loadJostBold(): Font {
  return loadFont(path.join("jost", "Jost-700-Bold.ttf"));
}

export function loadGlyphFont(fontId: string): GlyphFont {
  const relative = FONT_FILES[fontId];
  if (!relative) {
    throw new Error(`Unknown fontId ${fontId}`);
  }
  return glyphFontFromOpentype(loadFont(relative));
}

export function loadFontMap(fontIds: readonly string[]): FontMap {
  const fonts: Record<string, GlyphFont> = {};
  for (const fontId of fontIds) {
    fonts[fontId] = loadGlyphFont(fontId);
  }
  return fonts;
}

export function loadAllGlyphFonts(): FontMap {
  return loadFontMap(Object.keys(FONT_FILES));
}
