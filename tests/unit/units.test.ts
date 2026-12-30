import { describe, expect, it } from "vitest";
import { mmToPx } from "@/core/units";

describe("print pixel size", () => {
  it("matches the spec race-number PNG at 300 dpi", () => {
    expect(mmToPx(216, 300)).toBe(2551);
    expect(mmToPx(154, 300)).toBe(1819);
  });
});
