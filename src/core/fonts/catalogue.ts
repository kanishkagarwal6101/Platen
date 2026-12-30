/** Designer fontId values mapped to the shared TTF files in assets/fonts. */
export const FONT_FILES: Readonly<Record<string, string>> = {
  jost: "jost/Jost-400-Book.ttf",
  "jost-medium": "jost/Jost-500-Medium.ttf",
  "jost-bold": "jost/Jost-700-Bold.ttf",
  "ibm-plex-sans": "ibm-plex-sans/IBMPlexSans-Regular.ttf",
  "ibm-plex-sans-bold": "ibm-plex-sans/IBMPlexSans-Bold.ttf",
  "ibm-plex-serif": "ibm-plex-serif/IBMPlexSerif-Regular.ttf",
  "ibm-plex-serif-bold": "ibm-plex-serif/IBMPlexSerif-Bold.ttf",
  "ibm-plex-mono": "ibm-plex-mono/IBMPlexMono-Regular.ttf",
  "ibm-plex-mono-bold": "ibm-plex-mono/IBMPlexMono-Bold.ttf",
  lato: "lato/Lato-Regular.ttf",
  "lato-bold": "lato/Lato-Bold.ttf",
  "bebas-neue": "bebas-neue/BebasNeue-Regular.ttf",
  anton: "anton/Anton-Regular.ttf",
  "zilla-slab": "zilla-slab/ZillaSlab-Regular.ttf",
  "zilla-slab-bold": "zilla-slab/ZillaSlab-Bold.ttf",
  "barlow-condensed": "barlow-condensed/BarlowCondensed-Regular.ttf",
  "barlow-condensed-bold": "barlow-condensed/BarlowCondensed-Bold.ttf",
  "special-elite": "special-elite/SpecialElite-Regular.ttf",
};

export type DesignerFont = {
  id: string;
  label: string;
  family: string;
};

/** At least eight families, as SPEC §7.2 requires. Weights share a family. */
export const DESIGNER_FONTS: readonly DesignerFont[] = [
  { id: "jost", label: "Jost", family: "Jost" },
  { id: "jost-medium", label: "Jost Medium", family: "Jost" },
  { id: "jost-bold", label: "Jost Bold", family: "Jost" },
  { id: "ibm-plex-sans", label: "IBM Plex Sans", family: "IBM Plex Sans" },
  { id: "ibm-plex-sans-bold", label: "IBM Plex Sans Bold", family: "IBM Plex Sans" },
  { id: "ibm-plex-serif", label: "IBM Plex Serif", family: "IBM Plex Serif" },
  { id: "ibm-plex-serif-bold", label: "IBM Plex Serif Bold", family: "IBM Plex Serif" },
  { id: "ibm-plex-mono", label: "IBM Plex Mono", family: "IBM Plex Mono" },
  { id: "ibm-plex-mono-bold", label: "IBM Plex Mono Bold", family: "IBM Plex Mono" },
  { id: "lato", label: "Lato", family: "Lato" },
  { id: "lato-bold", label: "Lato Bold", family: "Lato" },
  { id: "bebas-neue", label: "Bebas Neue", family: "Bebas Neue" },
  { id: "anton", label: "Anton", family: "Anton" },
  { id: "zilla-slab", label: "Zilla Slab", family: "Zilla Slab" },
  { id: "zilla-slab-bold", label: "Zilla Slab Bold", family: "Zilla Slab" },
  { id: "barlow-condensed", label: "Barlow Condensed", family: "Barlow Condensed" },
  { id: "barlow-condensed-bold", label: "Barlow Condensed Bold", family: "Barlow Condensed" },
  { id: "special-elite", label: "Special Elite", family: "Special Elite" },
];

export const DESIGNER_FONT_IDS: readonly string[] = DESIGNER_FONTS.map(
  (font) => font.id,
);

export function isDesignerFontId(fontId: string): boolean {
  return fontId in FONT_FILES;
}
