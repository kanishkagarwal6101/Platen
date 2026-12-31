import type { JobStage } from "./stages";

/**
 * Customers may change artwork while the job is still a quote, and again after
 * payment while it waits in artwork (SPEC §7.5, D-2). Later stages print from an
 * approved snapshot, so new artwork there would silently disagree with it.
 */
export function customerCanEditArtwork(orderStatus: string, stage: string): boolean {
  if (orderStatus === "draft") {
    return stage === "quote";
  }
  return orderStatus === "paid" && (stage === "artwork" || stage === "quote");
}

/** Staff may replace artwork right up until production starts (SPEC §10). */
export function staffCanReplaceArtwork(stage: JobStage): boolean {
  return stage !== "production" && stage !== "completed";
}
