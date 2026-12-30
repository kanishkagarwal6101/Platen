/** Format integer minor units. Never use this result as an input to pricing. */
export function formatMinor(amountMinor: number, currency: string): string {
  if (!Number.isInteger(amountMinor)) {
    throw new Error("amountMinor must be an integer");
  }
  const sign = amountMinor < 0 ? "-" : "";
  const absolute = Math.abs(amountMinor);
  const major = Math.floor(absolute / 100);
  const minor = absolute % 100;
  const fraction = minor.toString().padStart(2, "0");
  if (currency === "GBP") {
    return `${sign}£${major}.${fraction}`;
  }
  if (currency === "INR") {
    return `${sign}₹${major}.${fraction}`;
  }
  return `${sign}${major}.${fraction} ${currency}`;
}

/**
 * Display-only unit price: gross ÷ quantity. Do not multiply this back.
 * Extra fraction digits appear when the division is not a whole minor unit.
 */
export function formatUnitMinor(
  grossMinor: number,
  quantity: number,
  currency: string,
): string {
  if (!Number.isInteger(grossMinor) || !Number.isInteger(quantity) || quantity < 1) {
    throw new Error("unit price needs integer gross and quantity ≥ 1");
  }
  if (grossMinor % quantity === 0) {
    return formatMinor(grossMinor / quantity, currency);
  }
  const major = grossMinor / quantity / 100;
  const symbol = currency === "GBP" ? "£" : currency === "INR" ? "₹" : "";
  const digits = major < 1 ? 4 : 3;
  const formatted = major.toFixed(digits);
  return symbol ? `${symbol}${formatted}` : `${formatted} ${currency}`;
}
