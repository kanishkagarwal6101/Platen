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
  nested = false,
}: {
  priced: ConfiguredPrice;
  quantity: number;
  currency: string;
  vatRateBp: number;
  onSwitchQuantity?: (quantity: number) => void;
  /** Set when the panel already sits inside a glass panel. */
  nested?: boolean;
}) {
  const [showNet, setShowNet] = useState(false);
  const frame = nested ? "well p-5 sm:p-6" : "glass p-5 sm:p-6";

  if (!priced.ok) {
    return (
      <section className={frame} aria-live="polite">
        <h2 className="text-base text-muted">Your price</h2>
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
    <section className={frame}>
      <h2 className="text-base text-muted">Your price</h2>
      <p
        className="mt-1 font-heading text-5xl tracking-tight text-ink"
        aria-live="polite"
      >
        <RollingPrice amountMinor={result.grossMinor} currency={currency} />
      </p>
      <p className="mt-1 text-sm text-muted">
        Including VAT · {formatUnitMinor(result.grossMinor, quantity, currency)}{" "}
        each
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4 text-sm">
        <dt className="text-muted">Discount</dt>
        <dd className="text-right text-ink">
          {result.discountBp === 0
            ? "None"
            : `${result.discountBp / 100}% on print`}
        </dd>
        <dt className="text-muted">Buy more, save</dt>
        <dd className="text-right text-ink">
          {nextTier
            ? `${nextTier.minQty}+ at ${nextTier.discountBp / 100}%`
            : "Best rate reached"}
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
        className="mt-4 min-h-11 text-sm text-accent hover:underline"
        onClick={() => setShowNet((value) => !value)}
        aria-expanded={showNet}
      >
        {showNet ? "Hide VAT breakdown" : "Show VAT breakdown"}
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
        <p className="mt-3 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-ink">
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
