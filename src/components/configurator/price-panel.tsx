"use client";

import { useState } from "react";
import { formatMinor, formatUnitMinor } from "@/core/money";
import type { ConfiguredPrice } from "@/core/pricing/configure";
import { RollingPrice } from "./rolling-price";

export function PricePanel({
  priced,
  quantity,
  currency,
  vatRateBp,
  onSwitchQuantity,
}: {
  priced: ConfiguredPrice;
  quantity: number;
  currency: string;
  vatRateBp: number;
  onSwitchQuantity?: (quantity: number) => void;
}) {
  const [showNet, setShowNet] = useState(false);

  if (!priced.ok) {
    return (
      <section className="border border-ink/15 bg-surface p-4" aria-live="polite">
        <h2 className="text-lg text-ink">Price</h2>
        <p className="mt-2 text-sm text-muted">
          Fix the highlighted fields to see a price. The values you typed stay as
          entered.
        </p>
      </section>
    );
  }

  const { result, nextTier, cheaperTier } = priced;
  const vatPercent = vatRateBp / 100;

  return (
    <section className="border border-ink/15 bg-surface p-4">
      <h2 className="text-lg text-ink">Price</h2>
      <p
        className="mt-2 font-heading text-4xl text-ink"
        aria-live="polite"
      >
        <RollingPrice amountMinor={result.grossMinor} currency={currency} />
      </p>
      <p className="mt-1 text-sm text-muted">
        Including VAT · {formatUnitMinor(result.grossMinor, quantity, currency)}{" "}
        each
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <dt className="text-muted">Discount</dt>
        <dd className="text-right text-ink">
          {result.discountBp === 0
            ? "None"
            : `${result.discountBp / 100}% on print`}
        </dd>
        <dt className="text-muted">Next tier</dt>
        <dd className="text-right text-ink">
          {nextTier
            ? `${nextTier.minQty}+ at ${nextTier.discountBp / 100}%`
            : "Top tier"}
        </dd>
        {result.setupFeeMinor > 0 ? (
          <>
            <dt className="text-muted">Setup</dt>
            <dd className="text-right text-ink">
              {formatMinor(result.setupFeeMinor, currency)}
            </dd>
          </>
        ) : null}
      </dl>
      <button
        type="button"
        className="mt-3 text-sm text-ink underline"
        onClick={() => setShowNet((value) => !value)}
        aria-expanded={showNet}
      >
        {showNet ? "Hide net and VAT" : "Show net and VAT"}
      </button>
      {showNet ? (
        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-muted">Net</dt>
          <dd className="text-right">{formatMinor(result.netMinor, currency)}</dd>
          <dt className="text-muted">VAT {vatPercent}%</dt>
          <dd className="text-right">{formatMinor(result.vatMinor, currency)}</dd>
        </dl>
      ) : null}
      {cheaperTier && onSwitchQuantity ? (
        <p className="mt-3 border border-warn/40 bg-base px-3 py-2 text-sm text-ink">
          {cheaperTier.quantity} costs less than {quantity}.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => onSwitchQuantity(cheaperTier.quantity)}
          >
            Switch to {cheaperTier.quantity}?
          </button>
        </p>
      ) : null}
    </section>
  );
}
