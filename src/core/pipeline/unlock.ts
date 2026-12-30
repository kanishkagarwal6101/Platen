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

export function latestProof<T extends { version: number }>(
  proofs: readonly T[],
): T | null {
  if (proofs.length === 0) {
    return null;
  }
  return proofs.reduce((best, row) => (row.version > best.version ? row : best));
}
