"use client";

import { useEffect, useRef, useState } from "react";
import { formatMinor } from "@/core/money";

const ROLL_MS = 200;

export function RollingPrice({
  amountMinor,
  currency,
}: {
  amountMinor: number;
  currency: string;
}) {
  const formatted = formatMinor(amountMinor, currency);
  const [display, setDisplay] = useState(formatted);
  const previousMinor = useRef(amountMinor);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || previousMinor.current === amountMinor) {
      setDisplay(formatted);
      previousMinor.current = amountMinor;
      return;
    }

    const from = previousMinor.current;
    const to = amountMinor;
    const started = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / ROLL_MS);
      const eased = 1 - (1 - t) * (1 - t);
      const current = Math.round(from + (to - from) * eased);
      setDisplay(formatMinor(current, currency));
      if (t < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      previousMinor.current = to;
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amountMinor, currency, formatted]);

  return <span>{display}</span>;
}
