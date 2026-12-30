import "server-only";

import { createHash } from "node:crypto";
import { canonicalJson } from "@/core/proofs/canonical";

export function snapshotHash(snapshot: unknown): string {
  return createHash("sha256").update(canonicalJson(snapshot)).digest("hex");
}

export function hashesMatch(stored: string, snapshot: unknown): boolean {
  return stored === snapshotHash(snapshot);
}
