import type { Font, PathCommand as OpentypePathCommand } from "opentype.js";
import type { GlyphFont, PathCommand } from "./glyph-font";

function mapCommand(command: OpentypePathCommand): PathCommand | null {
  switch (command.type) {
    case "M":
      return { type: "M", x: command.x, y: command.y };
    case "L":
      return { type: "L", x: command.x, y: command.y };
    case "C":
      return {
        type: "C",
        x1: command.x1,
        y1: command.y1,
        x2: command.x2,
        y2: command.y2,
        x: command.x,
        y: command.y,
      };
    case "Q":
      return {
        type: "Q",
        x1: command.x1,
        y1: command.y1,
        x: command.x,
        y: command.y,
      };
    case "Z":
      return { type: "Z" };
    default:
      return null;
  }
}

/** Wrap a parsed opentype.js font. Kerning stays off at every call site. */
export function glyphFontFromOpentype(font: Font): GlyphFont {
  return {
    unitsPerEm: font.unitsPerEm,
    ascender: font.ascender,
    descender: font.descender,
    hasChar(char: string): boolean {
      return font.hasChar(char);
    },
    advanceWidthEm(char: string): number {
      const glyph = font.charToGlyph(char);
      return (glyph.advanceWidth ?? 0) / font.unitsPerEm;
    },
    glyphCommands(
      char: string,
      x: number,
      baselineY: number,
      fontSize: number,
    ): PathCommand[] {
      const glyph = font.charToGlyph(char);
      const path = glyph.getPath(x, baselineY, fontSize);
      const commands: PathCommand[] = [];
      for (const command of path.commands) {
        const mapped = mapCommand(command);
        if (mapped) {
          commands.push(mapped);
        }
      }
      return commands;
    },
  };
}
