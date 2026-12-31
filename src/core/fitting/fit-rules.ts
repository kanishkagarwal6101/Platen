import type { TextElement } from "../layout/design";

export type FitRules = TextElement["fit"];

export const TEXT_PT_LIMITS = { min: 4, max: 1000 } as const;
export const TRACKING_LIMITS = { min: -0.05, max: 0.5 } as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Applies one edited fitting rule and keeps the set consistent. The limit the
 * customer did not touch gives way, so what they typed is what they get.
 */
export function editFitRules(
  fit: FitRules,
  change: Partial<Pick<FitRules, "minPt" | "maxPt" | "tracking">>,
): FitRules {
  let { minPt, maxPt, tracking } = fit;
  if (change.maxPt !== undefined && Number.isFinite(change.maxPt)) {
    maxPt = clamp(change.maxPt, TEXT_PT_LIMITS.min, TEXT_PT_LIMITS.max);
    minPt = Math.min(minPt, maxPt);
  }
  if (change.minPt !== undefined && Number.isFinite(change.minPt)) {
    minPt = clamp(change.minPt, TEXT_PT_LIMITS.min, TEXT_PT_LIMITS.max);
    maxPt = Math.max(maxPt, minPt);
  }
  if (change.tracking !== undefined && Number.isFinite(change.tracking)) {
    tracking = clamp(change.tracking, TRACKING_LIMITS.min, TRACKING_LIMITS.max);
  }
  // Shrink-to-fit tightens from tracking towards minTracking, never the other way.
  return { minPt, maxPt, tracking, minTracking: Math.min(fit.minTracking, tracking) };
}
