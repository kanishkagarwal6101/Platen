import { z } from "zod";
import type { IncludedCsvRow } from "./validate";

export const csvSnapshotRowSchema = z.object({
  rowNo: z.number().int().positive(),
  values: z.record(z.string(), z.string()),
});

export function parseCsvSnapshotRows(value: unknown): IncludedCsvRow[] | null {
  if (value === null || value === undefined) {
    return null;
  }
  const parsed = z.array(csvSnapshotRowSchema).safeParse(value);
  return parsed.success ? parsed.data : null;
}
