import type { IncludedCsvRow } from "./validate";

export type ContactSheetPick = {
  rowNo: number;
  reason: "first" | "last" | "longest";
  field?: string;
};

/**
 * Contact sheet rows: first, last, and the row with the longest value in each
 * field (SPEC §8.4). Duplicate row numbers appear once.
 */
export function contactSheetPicks(
  rows: readonly IncludedCsvRow[],
  fields: readonly string[],
): ContactSheetPick[] {
  if (rows.length === 0) {
    return [];
  }
  const picks: ContactSheetPick[] = [];
  const seen = new Set<number>();

  const add = (pick: ContactSheetPick) => {
    if (seen.has(pick.rowNo)) {
      return;
    }
    seen.add(pick.rowNo);
    picks.push(pick);
  };

  const first = rows[0];
  const last = rows[rows.length - 1];
  if (first) {
    add({ rowNo: first.rowNo, reason: "first" });
  }

  for (const field of fields) {
    let longest = rows[0];
    for (const row of rows) {
      const current = row.values[field] ?? "";
      const best = longest?.values[field] ?? "";
      if (current.length > best.length) {
        longest = row;
      }
    }
    if (longest) {
      add({ rowNo: longest.rowNo, reason: "longest", field });
    }
  }

  if (last) {
    add({ rowNo: last.rowNo, reason: "last" });
  }

  return picks;
}

export function findCsvRow(
  rows: readonly IncludedCsvRow[],
  query: string,
): IncludedCsvRow[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return [...rows];
  }
  return rows.filter((row) => {
    if (String(row.rowNo) === needle) {
      return true;
    }
    return Object.values(row.values).some((value) =>
      value.toLowerCase().includes(needle),
    );
  });
}
