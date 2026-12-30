export type PriceTier = {
  minQty: number;
  discountBp: number;
};

/** Highest tier whose min_qty is still ≤ quantity; otherwise 0. */
export function discountBpForQuantity(
  tiers: readonly PriceTier[],
  quantity: number,
): number {
  let discountBp = 0;
  let matchedMin = 0;
  for (const tier of tiers) {
    if (tier.minQty <= quantity && tier.minQty >= matchedMin) {
      matchedMin = tier.minQty;
      discountBp = tier.discountBp;
    }
  }
  return discountBp;
}

export function nextTierAfter(
  tiers: readonly PriceTier[],
  quantity: number,
): PriceTier | undefined {
  const upcoming = tiers
    .filter((tier) => tier.minQty > quantity)
    .sort((a, b) => a.minQty - b.minQty);
  return upcoming[0];
}
