# Phase 3 — layout and print engine

`fitText`, `layoutDesign`, PDF/PNG print renderers, and production filenames. The Konva designer, uploads, proofs UI, and checkout stay in later phases.

## Shared geometry

A design is JSON in millimetres. Origin is the top-left of the trim. `layoutDesign()` is the only function that turns that JSON into positioned shapes. Text leaves as outlined paths with kerning off.

`fitText()` uses real glyph advances from the TTF. Line height is `(ascender − descender) / unitsPerEm`. That is what produces the SPEC §7.4 Jost Bold goldens in a 180 × 80 mm box.

## Print output

- Page size = trim + bleed on each side.
- MediaBox and BleedBox = full page. TrimBox = trim, inset by bleed.
- Production PDF outlines fonts with opentype.js and pdf-lib. CMYK products use the formula conversion (D-15). Mono products use black ink.
- `mirror: true` flips the production page. Proofs stay readable.
- `cutLine: true` adds a 0.1 mm magenta outline at trim, in the PDF only.
- PNG is trim + bleed at the product dpi: `round(mm ÷ 25.4 × dpi)`.
- Filenames follow `OrderID_ProductType_Date_Output` when ids exist. Dates use Europe/London.

Phase 0 `/phase0` and `/api/internal/phase0/print` still use the original spike renderer.

## Generate a print file locally

```bash
npm run phase3:print
```

Writes race, stamp, and label PDF/PNG files plus `report.json` under `artifacts/phase3/`.

With the app running:

```
GET /api/internal/print?format=pdf|png|json&sample=race|stamp|label
```

Local Phase 0/3 internal routes run without `INTERNAL_SECRET`. Once that env var is set, those routes require `x-internal-secret`.

## Tests

```bash
npm test
```

`tests/unit/fit-text.test.ts` asserts the §7.4 goldens. `tests/unit/print-engine.test.ts` reads TrimBox/BleedBox back from the PDF and checks PNG pixel size.
