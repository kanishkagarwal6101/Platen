import { parseCsvSnapshotRows } from "@/core/csv/snapshot";
import type { ProofSnapshot } from "@/core/proofs/canonical";
import type { IncludedCsvRow } from "@/core/csv/validate";

export function csvRowsFromSnapshot(snapshot: ProofSnapshot): IncludedCsvRow[] | null {
  return parseCsvSnapshotRows(snapshot.csvRows);
}
