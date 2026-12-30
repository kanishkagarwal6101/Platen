import { describe, expect, it } from "vitest";
import { priceJob, type PriceJobInput } from "@/core/pricing/price-job";
import { discountBpForQuantity, nextTierAfter } from "@/core/pricing/tiers";
import { formatMinor, formatUnitMinor } from "@/core/money";

const VAT_RATE_BP = 2000;

const SEED_TIERS = [
  { minQty: 100, discountBp: 1000 },
  { minQty: 250, discountBp: 1500 },
  { minQty: 500, discountBp: 2000 },
  { minQty: 1000, discountBp: 3000 },
] as const;

type SpecCase = {
  name: string;
  widthMm: number;
  heightMm: number;
  baseRate: number;
  materialRatePerCm2: number;
  optionsRate: number;
  setupFeeMinor: number;
  quantity: number;
  discountBp: number;
  netMinor: number;
  vatMinor: number;
  grossMinor: number;
};

/** SPEC §6.3 required unit tests. Amounts in pence, 20% VAT. */
const SPEC_CASES: SpecCase[] = [
  {
    name: "Label 50 × 50, qty 1",
    widthMm: 50,
    heightMm: 50,
    baseRate: 40000,
    materialRatePerCm2: 1600,
    optionsRate: 0,
    setupFeeMinor: 500,
    quantity: 1,
    discountBp: 0,
    netMinor: 508,
    vatMinor: 102,
    grossMinor: 610,
  },
  {
    name: "Label 50 × 50, qty 99",
    widthMm: 50,
    heightMm: 50,
    baseRate: 40000,
    materialRatePerCm2: 1600,
    optionsRate: 0,
    setupFeeMinor: 500,
    quantity: 99,
    discountBp: 0,
    netMinor: 1292,
    vatMinor: 258,
    grossMinor: 1550,
  },
  {
    name: "Label 50 × 50, qty 100",
    widthMm: 50,
    heightMm: 50,
    baseRate: 40000,
    materialRatePerCm2: 1600,
    optionsRate: 0,
    setupFeeMinor: 500,
    quantity: 100,
    discountBp: 1000,
    netMinor: 1220,
    vatMinor: 244,
    grossMinor: 1464,
  },
  {
    name: "Label 50 × 50, qty 1000",
    widthMm: 50,
    heightMm: 50,
    baseRate: 40000,
    materialRatePerCm2: 1600,
    optionsRate: 0,
    setupFeeMinor: 500,
    quantity: 1000,
    discountBp: 3000,
    netMinor: 6100,
    vatMinor: 1220,
    grossMinor: 7320,
  },
  {
    name: "Race 210 × 148, qty 99",
    widthMm: 210,
    heightMm: 148,
    baseRate: 250000,
    materialRatePerCm2: 900,
    optionsRate: 30000,
    setupFeeMinor: 0,
    quantity: 99,
    discountBp: 0,
    netMinor: 5541,
    vatMinor: 1108,
    grossMinor: 6649,
  },
  {
    name: "Race 210 × 148, qty 100",
    widthMm: 210,
    heightMm: 148,
    baseRate: 250000,
    materialRatePerCm2: 900,
    optionsRate: 30000,
    setupFeeMinor: 0,
    quantity: 100,
    discountBp: 1000,
    netMinor: 5037,
    vatMinor: 1007,
    grossMinor: 6044,
  },
  {
    name: "Race 210 × 148, qty 500",
    widthMm: 210,
    heightMm: 148,
    baseRate: 250000,
    materialRatePerCm2: 900,
    optionsRate: 30000,
    setupFeeMinor: 0,
    quantity: 500,
    discountBp: 2000,
    netMinor: 22389,
    vatMinor: 4478,
    grossMinor: 26867,
  },
  {
    name: "Stamp 60 × 40, qty 1",
    widthMm: 60,
    heightMm: 40,
    baseRate: 6000000,
    materialRatePerCm2: 100000,
    optionsRate: 0,
    setupFeeMinor: 0,
    quantity: 1,
    discountBp: 0,
    netMinor: 840,
    vatMinor: 168,
    grossMinor: 1008,
  },
];

function inputFromCase(row: SpecCase): PriceJobInput {
  return {
    widthMm: row.widthMm,
    heightMm: row.heightMm,
    quantity: row.quantity,
    baseRate: row.baseRate,
    materialRatePerCm2: row.materialRatePerCm2,
    optionsRate: row.optionsRate,
    setupFeeMinor: row.setupFeeMinor,
    discountBp: row.discountBp,
    vatRateBp: VAT_RATE_BP,
  };
}

describe("priceJob SPEC §6.3", () => {
  it.each(SPEC_CASES)("$name", (row) => {
    const result = priceJob(inputFromCase(row));
    expect(result.netMinor).toBe(row.netMinor);
    expect(result.vatMinor).toBe(row.vatMinor);
    expect(result.grossMinor).toBe(row.grossMinor);
  });

  it("makes 99 labels cost more than 100 because of the tier jump", () => {
    const qty99 = priceJob(inputFromCase(SPEC_CASES[1]!));
    const qty100 = priceJob(inputFromCase(SPEC_CASES[2]!));
    expect(qty99.grossMinor).toBeGreaterThan(qty100.grossMinor);
  });
});

describe("volume discount tiers", () => {
  it.each([
    [99, 0],
    [100, 1000],
    [249, 1000],
    [250, 1500],
    [499, 1500],
    [500, 2000],
    [999, 2000],
    [1000, 3000],
  ] as const)("qty %s → %s bp", (quantity, discountBp) => {
    expect(discountBpForQuantity(SEED_TIERS, quantity)).toBe(discountBp);
  });

  it("names the next unused tier", () => {
    expect(nextTierAfter(SEED_TIERS, 99)?.minQty).toBe(100);
    expect(nextTierAfter(SEED_TIERS, 100)?.minQty).toBe(250);
    expect(nextTierAfter(SEED_TIERS, 1000)).toBeUndefined();
  });
});

describe("money display", () => {
  it("formats pence as pounds", () => {
    expect(formatMinor(610, "GBP")).toBe("£6.10");
    expect(formatMinor(1464, "GBP")).toBe("£14.64");
  });

  it("does not round a unit price back into the job total", () => {
    expect(formatUnitMinor(1464, 100, "GBP")).toBe("£0.1464");
  });
});
