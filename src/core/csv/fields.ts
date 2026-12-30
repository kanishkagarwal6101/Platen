import type { Design } from "../layout/design";

/** Unique CSV field names marked on text elements, in design order. */
export function designFieldNames(design: Design): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const element of design.elements) {
    if (element.type !== "text" || !element.field) {
      continue;
    }
    if (seen.has(element.field)) {
      continue;
    }
    seen.add(element.field);
    names.push(element.field);
  }
  return names;
}

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

/** Suggest a CSV column for each design field by matching names. */
export function suggestColumnMapping(
  headers: readonly string[],
  fields: readonly string[],
): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();
  for (const field of fields) {
    const exact = headers.find(
      (header) => header === field && !used.has(header),
    );
    if (exact) {
      mapping[field] = exact;
      used.add(exact);
      continue;
    }
    const loose = headers.find(
      (header) => normalise(header) === normalise(field) && !used.has(header),
    );
    if (loose) {
      mapping[field] = loose;
      used.add(loose);
    }
  }
  return mapping;
}

export function sampleCsv(fields: readonly string[]): string {
  const headers = fields.length > 0 ? fields : ["number", "name"];
  const example: Record<string, string> = {
    number: "007",
    name: "Alex",
    place: "1ST",
  };
  const values = headers.map((field) => example[field] ?? "SAMPLE");
  return `${headers.join(",")}\n${values.join(",")}\n`;
}

export function mapRow(
  row: Readonly<Record<string, string>>,
  mapping: Readonly<Record<string, string>>,
): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [field, column] of Object.entries(mapping)) {
    mapped[field] = row[column] ?? "";
  }
  return mapped;
}

export function firstMappedValue(
  fields: readonly string[],
  mapped: Readonly<Record<string, string>>,
): string {
  const first = fields[0];
  if (!first) {
    return "";
  }
  return mapped[first] ?? "";
}
