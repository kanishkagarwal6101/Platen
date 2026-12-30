import { PRINT_BATCH_SIZE } from "./limits";

export type PrintBatchWindow = {
  /** 0-based index of the first row in this batch. */
  start: number;
  /** 0-based exclusive end. */
  end: number;
  count: number;
  done: boolean;
};

/** Next 25-row window for a print run (SPEC §8.4). */
export function nextPrintBatch(
  rowsDone: number,
  rowsTotal: number,
  batchSize: number = PRINT_BATCH_SIZE,
): PrintBatchWindow {
  const start = Math.max(0, rowsDone);
  if (start >= rowsTotal) {
    return { start, end: start, count: 0, done: true };
  }
  const end = Math.min(rowsTotal, start + batchSize);
  return { start, end, count: end - start, done: false };
}

export function printBatchCount(
  rowsTotal: number,
  batchSize: number = PRINT_BATCH_SIZE,
): number {
  if (rowsTotal <= 0) {
    return 0;
  }
  return Math.ceil(rowsTotal / batchSize);
}
