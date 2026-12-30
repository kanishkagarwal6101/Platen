import { roundHalfUpDiv } from "./round";

/**
 * Rates are integers in 1/10000 of a minor unit. Area is whole mm².
 * The extra 100 in the divisor converts mm² to cm² without floating point.
 */
const LINE_NET_DIVISOR = 100n * 10000n * 10000n;
const BP_DIVISOR = 10000n;

export type PriceJobInput = {
  widthMm: number;
  heightMm: number;
  quantity: number;
  baseRate: number;
  materialRatePerCm2: number;
  optionsRate: number;
  setupFeeMinor: number;
  discountBp: number;
  vatRateBp: number;
};

export type PriceJobResult = {
  areaMm2: number;
  discountBp: number;
  lineNetMinor: number;
  setupFeeMinor: number;
  netMinor: number;
  vatMinor: number;
  grossMinor: number;
};

function assertInt(name: string, value: number, min: number): void {
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`${name} must be an integer ≥ ${min}`);
  }
}

function assertSafeMinor(name: string, value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error(`${name} exceeds the safe integer range`);
  }
  return Number(value);
}

/**
 * Pure job price. Browser and server share this so the live total matches
 * the charged total. Never accept a client-supplied money amount.
 */
export function priceJob(input: PriceJobInput): PriceJobResult {
  assertInt("widthMm", input.widthMm, 1);
  assertInt("heightMm", input.heightMm, 1);
  assertInt("quantity", input.quantity, 1);
  assertInt("baseRate", input.baseRate, 0);
  assertInt("materialRatePerCm2", input.materialRatePerCm2, 0);
  assertInt("optionsRate", input.optionsRate, 0);
  assertInt("setupFeeMinor", input.setupFeeMinor, 0);
  assertInt("discountBp", input.discountBp, 0);
  assertInt("vatRateBp", input.vatRateBp, 0);
  if (input.discountBp > 9000) {
    throw new Error("discountBp must be ≤ 9000");
  }

  const areaMm2 = input.widthMm * input.heightMm;
  const inner =
    BigInt(input.baseRate) * 100n +
    BigInt(areaMm2) * BigInt(input.materialRatePerCm2) +
    BigInt(input.optionsRate) * 100n;
  const numerator =
    inner * BigInt(input.quantity) * BigInt(10000 - input.discountBp);
  const lineNetMinor = assertSafeMinor(
    "lineNetMinor",
    roundHalfUpDiv(numerator, LINE_NET_DIVISOR),
  );
  const netMinor = lineNetMinor + input.setupFeeMinor;
  const vatMinor = assertSafeMinor(
    "vatMinor",
    roundHalfUpDiv(BigInt(netMinor) * BigInt(input.vatRateBp), BP_DIVISOR),
  );

  return {
    areaMm2,
    discountBp: input.discountBp,
    lineNetMinor,
    setupFeeMinor: input.setupFeeMinor,
    netMinor,
    vatMinor,
    grossMinor: netMinor + vatMinor,
  };
}
