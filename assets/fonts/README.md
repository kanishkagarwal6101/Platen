# Designer and print-engine fonts

SPEC §7.2 requires at least eight open-licence TTF families, used by both the browser and the server from these same files. SPEC §3 names `assets/fonts/` as that store. opentype.js reads TTF outlines from here; preview and print must not depend on fonts installed on the machine.

SPEC and the PRD name two families explicitly:

- **Jost** — geometric sans for headings (SPEC §13.1). SPEC §7.4 `fitText` golden values are defined against **Jost Bold**.
- **IBM Plex Sans** — body and specs, with tabular figures (SPEC §13.1).

The PRD asks for geometric headings and a body face built for dense specs. It does not list the other designer families. The remaining families below fill the eight-family minimum with static TTFs that opentype.js can measure without instantiating a variable font.

No family was substituted. Every SPEC-named family was obtained from its official source.

## Families

| Family | Role | Licence | Files |
|---|---|---|---|
| Jost | SPEC headings; §7.4 tests use Bold | SIL OFL 1.1 | `jost/Jost-400-Book.ttf`, `jost/Jost-500-Medium.ttf`, `jost/Jost-700-Bold.ttf` |
| IBM Plex Sans | SPEC body and specs | SIL OFL 1.1 | `ibm-plex-sans/IBMPlexSans-Regular.ttf`, `ibm-plex-sans/IBMPlexSans-Bold.ttf` |
| IBM Plex Serif | Serif for trophies, stamps, labels | SIL OFL 1.1 | `ibm-plex-serif/IBMPlexSerif-Regular.ttf`, `ibm-plex-serif/IBMPlexSerif-Bold.ttf` |
| IBM Plex Mono | Monospace for codes and specs | SIL OFL 1.1 | `ibm-plex-mono/IBMPlexMono-Regular.ttf`, `ibm-plex-mono/IBMPlexMono-Bold.ttf` |
| Lato | Humanist sans | SIL OFL 1.1 | `lato/Lato-Regular.ttf`, `lato/Lato-Bold.ttf` |
| Bebas Neue | Condensed display for race numbers | SIL OFL 1.1 | `bebas-neue/BebasNeue-Regular.ttf` |
| Anton | Heavy display | SIL OFL 1.1 | `anton/Anton-Regular.ttf` |
| Zilla Slab | Industrial slab | SIL OFL 1.1 | `zilla-slab/ZillaSlab-Regular.ttf`, `zilla-slab/ZillaSlab-Bold.ttf` |
| Barlow Condensed | Condensed gothic for bibs and boards | SIL OFL 1.1 | `barlow-condensed/BarlowCondensed-Regular.ttf`, `barlow-condensed/BarlowCondensed-Bold.ttf` |
| Special Elite | Typewriter face for stamps | Apache License 2.0 | `special-elite/SpecialElite-Regular.ttf` |

Jost’s regular upright is published as **Book** (weight 400), not as a file named Regular. Map designer `fontId` values to these paths. Keep using `Jost-700-Bold.ttf` for the §7.4 tests.

Each family folder includes its licence (`OFL.txt`, or `LICENSE.txt` for Special Elite). Do not rename the font files in a way that drops the original family name; IBM Plex uses the Reserved Font Name “Plex”.

## Sources

- Jost: [indestructible-type/Jost](https://github.com/indestructible-type/Jost) static TTF release
- IBM Plex Sans and Serif: [IBM/plex](https://github.com/IBM/plex) `fonts/complete/ttf`
- IBM Plex Mono, Lato, Bebas Neue, Anton, Zilla Slab, Barlow Condensed, Special Elite: [google/fonts](https://github.com/google/fonts)

Static TTFs were preferred over the variable files currently on Google Fonts so glyph advances stay stable for `fitText()`.
