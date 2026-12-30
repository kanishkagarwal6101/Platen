export const JOB_STAGES = [
  "quote",
  "order",
  "artwork",
  "proof",
  "production",
  "completed",
] as const;

export type JobStage = (typeof JOB_STAGES)[number];

export const FILES_STATUSES = ["locked", "generating", "ready", "failed"] as const;
export type FilesStatus = (typeof FILES_STATUSES)[number];

export const ARTWORK_SOURCES = ["designer", "upload"] as const;
export type ArtworkSource = (typeof ARTWORK_SOURCES)[number];

export const PROOF_STATUSES = [
  "pending",
  "approved",
  "changes_requested",
  "superseded",
] as const;
export type ProofStatus = (typeof PROOF_STATUSES)[number];

export function isJobStage(value: string): value is JobStage {
  return (JOB_STAGES as readonly string[]).includes(value);
}
