import { z } from "zod";

export const csvMergeStateSchema = z.object({
  assetId: z.string().uuid().nullable(),
  sha256: z.string().nullable(),
  headers: z.array(z.string()),
  mapping: z.record(z.string(), z.string()),
  copiesPerRow: z.number().int().positive(),
  excludedRowNos: z.array(z.number().int().positive()),
  rows: z.array(z.record(z.string(), z.string())),
  included: z.array(
    z.object({
      rowNo: z.number().int().positive(),
      values: z.record(z.string(), z.string()),
    }),
  ),
});

export type CsvMergeState = z.infer<typeof csvMergeStateSchema>;

export function readCsvMerge(config: unknown): CsvMergeState | null {
  if (!config || typeof config !== "object") {
    return null;
  }
  const record = config as Record<string, unknown>;
  const parsed = csvMergeStateSchema.safeParse(record.csvMerge);
  return parsed.success ? parsed.data : null;
}

export function withCsvMerge(
  config: Record<string, unknown>,
  csvMerge: CsvMergeState | null,
): Record<string, unknown> {
  if (!csvMerge) {
    const next = { ...config };
    delete next.csvMerge;
    return next;
  }
  return { ...config, csvMerge };
}
