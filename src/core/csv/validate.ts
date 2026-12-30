import { fitText } from "../fitting/fit-text";
import type { FontMap } from "../fitting/glyph-font";
import type { Design, TextElement } from "../layout/design";
import { CSV_QUANTITY_MAX } from "./limits";
import { mapRow } from "./fields";
import type { CsvRow } from "./parse";

export type CsvIssue = {
  rowNo: number;
  field: string;
  code: "MISSING_COLUMN" | "EMPTY_VALUE" | "FIT_OVERFLOW" | "MISSING_GLYPH" | "UNKNOWN_FONT";
  message: string;
};

export type CsvWarning = {
  rowNo: number;
  field: string;
  code: "DUPLICATE_VALUE";
  message: string;
};

export type IncludedCsvRow = {
  rowNo: number;
  values: Record<string, string>;
};

export type ValidateCsvResult = {
  ok: boolean;
  issues: CsvIssue[];
  warnings: CsvWarning[];
  included: IncludedCsvRow[];
};

function textFields(design: Design): TextElement[] {
  return design.elements.filter(
    (element): element is TextElement =>
      element.type === "text" && Boolean(element.field),
  );
}

/**
 * Validate mapped CSV rows against the design. Errors block the proof unless
 * the customer excludes those rows by explicit choice (SPEC §8.4).
 */
export function validateCsvMerge(args: {
  design: Design;
  fonts: FontMap;
  headers: readonly string[];
  rows: readonly CsvRow[];
  mapping: Readonly<Record<string, string>>;
  requiredFields: readonly string[];
  excludedRowNos?: readonly number[];
}): ValidateCsvResult {
  const issues: CsvIssue[] = [];
  const warnings: CsvWarning[] = [];
  const excluded = new Set(args.excludedRowNos ?? []);
  const headerSet = new Set(args.headers);

  for (const field of args.requiredFields) {
    const column = args.mapping[field];
    if (!column || !headerSet.has(column)) {
      issues.push({
        rowNo: 0,
        field,
        code: "MISSING_COLUMN",
        message: `Map a CSV column to ${field}.`,
      });
    }
  }

  const fields = textFields(args.design);
  const included: IncludedCsvRow[] = [];
  const seenNumbers = new Map<string, number>();

  args.rows.forEach((row, index) => {
    const rowNo = index + 1;
    if (excluded.has(rowNo)) {
      return;
    }
    const values = mapRow(row, args.mapping);
    let rowOk = true;

    for (const element of fields) {
      const field = element.field;
      if (!field) {
        continue;
      }
      const value = values[field] ?? "";
      if (value.length === 0) {
        issues.push({
          rowNo,
          field,
          code: "EMPTY_VALUE",
          message: `Row ${rowNo}, ${field}: the value is empty.`,
        });
        rowOk = false;
        continue;
      }

      const font = args.fonts[element.fontId];
      if (!font) {
        issues.push({
          rowNo,
          field,
          code: "UNKNOWN_FONT",
          message: `Row ${rowNo}, ${field}: unknown font ${element.fontId}.`,
        });
        rowOk = false;
        continue;
      }

      const fitted = fitText({
        text: value,
        font,
        boxWidthMm: element.w,
        boxHeightMm: element.h,
        minPt: element.fit.minPt,
        maxPt: element.fit.maxPt,
        tracking: element.fit.tracking,
        minTracking: element.fit.minTracking,
      });
      if (!fitted.ok) {
        if (fitted.code === "MISSING_GLYPH") {
          issues.push({
            rowNo,
            field,
            code: "MISSING_GLYPH",
            message: `Row ${rowNo}, ${field}: the font has no glyph for ${fitted.glyph}.`,
          });
        } else {
          issues.push({
            rowNo,
            field,
            code: "FIT_OVERFLOW",
            message: `Row ${rowNo}, ${field}: too long to print at the minimum size.`,
          });
        }
        rowOk = false;
      }
    }

    const numberValue = values.number;
    if (numberValue && numberValue.length > 0) {
      const previous = seenNumbers.get(numberValue);
      if (previous !== undefined) {
        warnings.push({
          rowNo,
          field: "number",
          code: "DUPLICATE_VALUE",
          message: `Row ${rowNo}, number: ${numberValue} is also on row ${previous}.`,
        });
      } else {
        seenNumbers.set(numberValue, rowNo);
      }
    }

    if (rowOk) {
      included.push({ rowNo, values });
    }
  });

  return {
    ok: issues.length === 0,
    issues,
    warnings,
    included,
  };
}

export function csvQuantity(includedRows: number, copiesPerRow: number): number {
  return includedRows * copiesPerRow;
}

export function csvQuantityIssue(
  includedRows: number,
  copiesPerRow: number,
): string | null {
  if (!Number.isInteger(copiesPerRow) || copiesPerRow < 1) {
    return "Copies per row must be a whole number of at least 1.";
  }
  const quantity = csvQuantity(includedRows, copiesPerRow);
  if (includedRows < 1) {
    return "Include at least one CSV row.";
  }
  if (quantity > CSV_QUANTITY_MAX) {
    return `A CSV job can print at most ${CSV_QUANTITY_MAX} items.`;
  }
  return null;
}
