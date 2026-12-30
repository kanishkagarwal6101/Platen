/** SPEC §8.4 and platform traps: 500 rows, 1 MB, batches of 25. */
export const CSV_MAX_ROWS = 500;
export const CSV_MAX_BYTES = 1_048_576;
export const CSV_QUANTITY_MAX = 500;
export const PRINT_BATCH_SIZE = 25;
export const PRINT_LEASE_MS = 4 * 60 * 1000;
export const MAIN_PDF_MAX_BYTES = 50 * 1024 * 1024;
