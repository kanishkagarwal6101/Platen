/**
 * Font metrics and outlines used by fitText() and layoutDesign().
 * Callers supply a parsed font; core never reads files.
 */
export type PathCommand =
  | { type: "M"; x: number; y: number }
  | { type: "L"; x: number; y: number }
  | { type: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: "Q"; x1: number; y1: number; x: number; y: number }
  | { type: "Z" };

export type GlyphFont = {
  unitsPerEm: number;
  ascender: number;
  descender: number;
  hasChar(char: string): boolean;
  advanceWidthEm(char: string): number;
  glyphCommands(
    char: string,
    x: number,
    baselineY: number,
    fontSize: number,
  ): PathCommand[];
};

export type FontMap = Readonly<Record<string, GlyphFont>>;

export function lineHeightEm(font: GlyphFont): number {
  return (font.ascender - font.descender) / font.unitsPerEm;
}

export function commandsToPathData(
  commands: readonly PathCommand[],
  decimalPlaces = 3,
): string {
  const round = (value: number): string => value.toFixed(decimalPlaces);
  const parts: string[] = [];
  for (const command of commands) {
    switch (command.type) {
      case "M":
        parts.push(`M${round(command.x)} ${round(command.y)}`);
        break;
      case "L":
        parts.push(`L${round(command.x)} ${round(command.y)}`);
        break;
      case "C":
        parts.push(
          `C${round(command.x1)} ${round(command.y1)} ${round(command.x2)} ${round(command.y2)} ${round(command.x)} ${round(command.y)}`,
        );
        break;
      case "Q":
        parts.push(
          `Q${round(command.x1)} ${round(command.y1)} ${round(command.x)} ${round(command.y)}`,
        );
        break;
      case "Z":
        parts.push("Z");
        break;
    }
  }
  return parts.join("");
}
