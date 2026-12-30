import type { ArtworkSource, ProofStatus } from "./stages";

export type CheckoutProof = {
  status: ProofStatus;
  snapshotHash: string;
};

/**
 * D-2: designer jobs must be approved before payment. Upload jobs may be paid
 * first; staff check the file afterwards.
 */
export function canPayForJob(args: {
  artworkSource: ArtworkSource;
  latestProof: CheckoutProof | null;
  snapshotHashMatches: boolean;
  hasUpload: boolean;
}): { ok: true } | { ok: false; code: string; message: string } {
  if (args.artworkSource === "designer") {
    if (!args.latestProof || args.latestProof.status !== "approved") {
      return {
        ok: false,
        code: "PROOF_NOT_APPROVED",
        message: "Approve the current proof before paying for a designed job.",
      };
    }
    if (!args.snapshotHashMatches) {
      return {
        ok: false,
        code: "PROOF_HASH_MISMATCH",
        message: "The approved proof no longer matches this design. Issue a new version.",
      };
    }
    return { ok: true };
  }

  if (!args.hasUpload) {
    return {
      ok: false,
      code: "UPLOAD_REQUIRED",
      message: "Upload the artwork before paying for this job.",
    };
  }
  return { ok: true };
}
