import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "opentype.js";
import { describe, expect, it } from "vitest";
import { glyphFontFromOpentype } from "@/core/fitting/opentype-font";
import type { FontMap } from "@/core/fitting/glyph-font";
import type { Design } from "@/core/layout/design";
import { validateCsvMerge, csvQuantity, csvQuantityIssue } from "@/core/csv/validate";

function loadFont(relative: string) {
  const buffer = readFileSync(path.join(process.cwd(), "assets", "fonts", relative));
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  return glyphFontFromOpentype(parse(arrayBuffer));
}

const fonts: FontMap = {
  "jost-bold": loadFont("jost/Jost-700-Bold.ttf"),
  "ibm-plex-sans": loadFont("ibm-plex-sans/IBMPlexSans-Regular.ttf"),
};

const design: Design = {
  schema: 1,
  trim: { w: 210, h: 148, shape: "rect" },
  background: { colour: "#FFFFFF" },
  elements: [
    {
      id: "number",
      name: "Number",
      type: "text",
      text: "1042",
      field: "number",
      x: 15,
      y: 34,
      w: 180,
      h: 80,
      rotation: 0,
      fontId: "jost-bold",
      colour: "#16191A",
      align: "centre",
      fit: { minPt: 60, maxPt: 400, tracking: 0, minTracking: -0.04 },
    },
    {
      id: "name",
      name: "Name",
      type: "text",
      text: "NAME",
      field: "name",
      x: 15,
      y: 118,
      w: 40,
      h: 16,
      rotation: 0,
      fontId: "ibm-plex-sans",
      colour: "#16191A",
      align: "centre",
      fit: { minPt: 10, maxPt: 28, tracking: 0, minTracking: -0.04 },
    },
  ],
};

describe("CSV row validation", () => {
  it("blocks a missing column and an empty value", () => {
    const missing = validateCsvMerge({
      design,
      fonts,
      headers: ["number"],
      rows: [{ number: "1042" }],
      mapping: { number: "number" },
      requiredFields: ["number", "name"],
    });
    expect(missing.ok).toBe(false);
    expect(missing.issues.some((issue) => issue.code === "MISSING_COLUMN")).toBe(true);

    const empty = validateCsvMerge({
      design,
      fonts,
      headers: ["number", "name"],
      rows: [{ number: "1042", name: "" }],
      mapping: { number: "number", name: "name" },
      requiredFields: ["number", "name"],
    });
    expect(empty.ok).toBe(false);
    expect(empty.issues[0]?.message).toBe("Row 1, name: the value is empty.");
  });

  it("reports overflow with the SPEC row message and allows excluding that row", () => {
    const rows = [
      { number: "7", name: "Alex" },
      { number: "8", name: "MAXIMILIANA-ROSE THE FOURTH OF KOLKATA" },
    ];
    const blocked = validateCsvMerge({
      design,
      fonts,
      headers: ["number", "name"],
      rows,
      mapping: { number: "number", name: "name" },
      requiredFields: ["number", "name"],
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.issues[0]?.message).toBe(
      "Row 2, name: too long to print at the minimum size.",
    );

    const excluded = validateCsvMerge({
      design,
      fonts,
      headers: ["number", "name"],
      rows,
      mapping: { number: "number", name: "name" },
      requiredFields: ["number", "name"],
      excludedRowNos: [2],
    });
    expect(excluded.ok).toBe(true);
    expect(excluded.included).toHaveLength(1);
  });

  it("warns on duplicate race numbers and still allows them", () => {
    const result = validateCsvMerge({
      design,
      fonts,
      headers: ["number", "name"],
      rows: [
        { number: "1042", name: "Alex" },
        { number: "1042", name: "Sam" },
      ],
      mapping: { number: "number", name: "name" },
      requiredFields: ["number", "name"],
    });
    expect(result.ok).toBe(true);
    expect(result.warnings[0]?.code).toBe("DUPLICATE_VALUE");
  });

  it("refuses emoji the font cannot draw", () => {
    const result = validateCsvMerge({
      design,
      fonts,
      headers: ["number", "name"],
      rows: [{ number: "7", name: "Alex😀" }],
      mapping: { number: "number", name: "name" },
      requiredFields: ["number", "name"],
    });
    expect(result.ok).toBe(false);
    expect(result.issues[0]?.code).toBe("MISSING_GLYPH");
  });

  it("caps CSV quantity at 500", () => {
    expect(csvQuantity(50, 2)).toBe(100);
    expect(csvQuantityIssue(500, 1)).toBeNull();
    expect(csvQuantityIssue(500, 2)).toMatch(/500/);
  });
});
