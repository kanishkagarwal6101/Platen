import { describe, expect, it } from "vitest";
import {
  basisPointsFromPercent,
  percentFromBasisPoints,
  rateFromMajor,
  rateToMajor,
} from "@/core/pricing/rate-units";

describe("admin price entry", () => {
  it("converts typed prices to stored rates exactly", () => {
    expect(rateFromMajor("0.25")).toBe(250_000);
    expect(rateFromMajor("1")).toBe(1_000_000);
    expect(rateFromMajor("0.0016")).toBe(1_600);
    expect(rateFromMajor("0.29")).toBe(290_000);
  });

  it("refuses anything that is not a plain positive price", () => {
    for (const text of ["", "-1", "1e3", "abc", "1.1234567", "9999"]) {
      expect(rateFromMajor(text), text).toBeNull();
    }
  });

  it("round-trips every stored rate", () => {
    for (const rate of [0, 1, 1_600, 40_000, 250_000, 1_000_000, 12_345_678]) {
      expect(rateFromMajor(rateToMajor(rate)), String(rate)).toBe(rate);
    }
    expect(rateToMajor(1_000_000)).toBe("1.00");
  });

  it("converts discounts between percent and basis points", () => {
    expect(basisPointsFromPercent("12.5")).toBe(1250);
    expect(basisPointsFromPercent("5")).toBe(500);
    expect(basisPointsFromPercent("100")).toBeNull();
    expect(percentFromBasisPoints(1250)).toBe("12.5");
    expect(percentFromBasisPoints(500)).toBe("5");
  });
});
