/**
 * Canonical JSON with sorted object keys so the same snapshot always hashes
 * the same way (SPEC §9.2). Arrays keep their order.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    sorted[key] = sortValue(record[key]);
  }
  return sorted;
}

export type ProofSnapshot = {
  schema: 1;
  artworkSource: "designer" | "upload";
  design: unknown;
  config: unknown;
  print: unknown;
  assetHashes: string[];
  csvRows: unknown[] | null;
  upload: {
    assetId: string;
    sha256: string | null;
    mime: string;
    /** Where the file sits on the piece, fixed at approval. Absent before D-50. */
    design?: unknown;
  } | null;
};

/** The artwork that was approved, drawn here or uploaded. */
export function snapshotDesign(snapshot: ProofSnapshot): unknown {
  return snapshot.artworkSource === "designer"
    ? snapshot.design
    : (snapshot.upload?.design ?? null);
}
