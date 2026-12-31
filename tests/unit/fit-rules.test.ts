import { describe, expect, it } from "vitest";
import { editFitRules } from "@/core/fitting/fit-rules";

const fit = { minPt: 8, maxPt: 48, tracking: 0, minTracking: -0.04 };

describe("text size controls", () => {
  it("lets the edited limit win and moves the other out of its way", () => {
    expect(editFitRules(fit, { maxPt: 6 })).toMatchObject({ minPt: 6, maxPt: 6 });
    expect(editFitRules(fit, { minPt: 60 })).toMatchObject({ minPt: 60, maxPt: 60 });
  });

  it("clamps nonsense and ignores values that are not numbers", () => {
    expect(editFitRules(fit, { maxPt: 1e9 }).maxPt).toBe(1000);
    expect(editFitRules(fit, { minPt: -5 }).minPt).toBe(4);
    expect(editFitRules(fit, { maxPt: Number.NaN })).toEqual(fit);
  });

  it("keeps the tightest spacing at or below the chosen spacing", () => {
    expect(editFitRules(fit, { tracking: 0.2 })).toMatchObject({ tracking: 0.2, minTracking: -0.04 });
    expect(editFitRules(fit, { tracking: -0.05 }).minTracking).toBe(-0.05);
  });
});
