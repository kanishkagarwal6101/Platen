/** Rates are stored as 1/10000 of a minor unit (SPEC §6), so one rupee or pound is this many. */
const RATE_UNITS_PER_MAJOR = 1_000_000;
const DECIMALS = 6;
/** Postgres integer column limit. */
const MAX_RATE = 2_147_483_647;

/** "0.25" → 250000. Reads the digits directly, so no floating point touches a price. */
export function rateFromMajor(text: string): number | null {
  const match = /^(\d{1,6})(?:\.(\d{1,6}))?$/.exec(text.trim());
  if (!match) {
    return null;
  }
  const whole = Number(match[1]) * RATE_UNITS_PER_MAJOR;
  const rate = whole + Number((match[2] ?? "").padEnd(DECIMALS, "0"));
  return rate <= MAX_RATE ? rate : null;
}

/** 250000 → "0.25", with at least two decimals so it reads as money. */
export function rateToMajor(rate: number): string {
  const whole = Math.floor(rate / RATE_UNITS_PER_MAJOR);
  const fraction = String(rate % RATE_UNITS_PER_MAJOR)
    .padStart(DECIMALS, "0")
    .replace(/0{1,4}$/, "");
  return `${whole}.${fraction}`;
}

/** "12.5" → 1250 basis points. */
export function basisPointsFromPercent(text: string): number | null {
  const match = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) {
    return null;
  }
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function percentFromBasisPoints(basisPoints: number): string {
  const fraction = String(basisPoints % 100).padStart(2, "0").replace(/0+$/, "");
  const whole = Math.floor(basisPoints / 100);
  return fraction ? `${whole}.${fraction}` : String(whole);
}
