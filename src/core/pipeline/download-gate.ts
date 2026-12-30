/**
 * Production ZIP and print files are admin-only, and only after the approval
 * and payment gate (SPEC §4, §9.2, D-3).
 */
export function canDownloadProductionFiles(args: {
  isAdmin: boolean;
  filesUnlocked: boolean;
  filesReady: boolean;
}): boolean {
  return args.isAdmin && args.filesUnlocked && args.filesReady;
}

export function productionDownloadBlockReason(args: {
  isAdmin: boolean;
  filesUnlocked: boolean;
  filesReady: boolean;
  unlockReason: string;
}): string | null {
  if (!args.isAdmin) {
    return "Not found.";
  }
  if (!args.filesUnlocked) {
    return args.unlockReason;
  }
  if (!args.filesReady) {
    return "Print files are not ready yet.";
  }
  return null;
}
