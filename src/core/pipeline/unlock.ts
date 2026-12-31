import type { ProofStatus } from "./stages";

export type UnlockProof = {
  version: number;
  status: ProofStatus;
  snapshotHash: string;
};

/**
 * SPEC §9.2 gate. Print files unlock only when the latest proof is approved,
 * its stored hash still matches the snapshot, and the order is paid.
 */
export function canUnlockFiles(args: {
  latestProof: UnlockProof | null;
  snapshotHashMatches: boolean;
  orderPaid: boolean;
}): boolean {
  if (!args.orderPaid || !args.latestProof) {
    return false;
  }
  if (args.latestProof.status !== "approved") {
    return false;
  }
  return args.snapshotHashMatches;
}

/**
 * Asking again for unchanged artwork must not cancel a version the customer is
 * reviewing or has approved. Only the latest version counts, and a version with
 * requested changes or a reopened one always needs a fresh issue.
 */
export function reusableProof<
  T extends { version: number; status: string; snapshot_hash: string },
>(proofs: readonly T[], hash: string): T | null {
  const latest = latestProof(proofs);
  if (!latest || latest.snapshot_hash !== hash) {
    return null;
  }
  return latest.status === "pending" || latest.status === "approved" ? latest : null;
}

export function latestProof<T extends { version: number }>(
  proofs: readonly T[],
): T | null {
  if (proofs.length === 0) {
    return null;
  }
  return proofs.reduce((best, row) => (row.version > best.version ? row : best));
}
