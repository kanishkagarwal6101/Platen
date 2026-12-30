/**
 * D-3: customers see files_status, proofs, uploads, CSVs and invoices.
 * Production paths, print_files rows and the production bucket stay admin-only.
 */
export type CustomerJobFiles = {
  filesStatus: string;
};

export function customerJobFiles(filesStatus: string): CustomerJobFiles {
  return { filesStatus };
}

export function containsProductionLeak(value: unknown): boolean {
  const json = JSON.stringify(value);
  return (
    json.includes("production/") ||
    json.includes("print_files") ||
    json.includes("J1-PRINT") ||
    json.includes("-PRINT.pdf") ||
    json.includes("-PRINT.png")
  );
}
