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
        message: "Approve the artwork preview before you pay.",
      };
    }
    if (!args.snapshotHashMatches) {
      return {
        ok: false,
        code: "PROOF_HASH_MISMATCH",
        message: "The design changed after you approved it. Open a new preview and approve it again.",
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
