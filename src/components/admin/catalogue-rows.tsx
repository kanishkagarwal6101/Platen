"use client";

import { useState, type ReactNode } from "react";
import {
  basisPointsFromPercent,
  percentFromBasisPoints,
  rateFromMajor,
  rateToMajor,
} from "@/core/pricing/rate-units";
import { apiMessage } from "@/lib/api-message";

export type MaterialRow = { id: string; name: string; rate_per_cm2: number; active: boolean };
export type OptionRow = {
  id: string;
  group_key: string;
  label: string;
  price_per_unit: number;
  active: boolean;
};
export type TierRow = { id: string; min_qty: number; discount_bp: number };

type Notice = { ok: boolean; text: string } | null;

function EditRow({
  productId,
  build,
  children,
}: {
  productId: string;
  /** Returns the request body, or a message saying what to correct. */
  build: () => Record<string, unknown> | string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function save() {
    const body = build();
    if (typeof body === "string") {
      setNotice({ ok: false, text: body });
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/admin/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setNotice(
        response.ok
          ? { ok: true, text: "Saved." }
          : { ok: false, text: await apiMessage(response, "Could not save.") },
      );
    } catch {
      setNotice({ ok: false, text: "Could not save. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="well p-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {children}
        <button type="submit" className="btn btn-glass" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
      {notice ? (
        <p role="status" className={`mt-2 text-sm ${notice.ok ? "text-ok" : "text-danger"}`}>
          {notice.text}
        </p>
      ) : null}
    </li>
  );
}

function Field({
  label,
  value,
  onChange,
  wide = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  wide?: boolean;
}) {
  return (
    <label className={`text-sm text-muted ${wide ? "min-w-48 flex-1" : "w-36"}`}>
      {label}
      <input
        className="field mt-1 w-full"
        inputMode={wide ? undefined : "decimal"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ActiveBox({ active, onChange }: { active: boolean; onChange: (active: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={active}
        onChange={(event) => onChange(event.target.checked)}
      />
      Offered
    </label>
  );
}

const PRICE_HELP = "Enter a price such as 0.25, with up to 6 decimals.";

export function MaterialEditRow({
  productId,
  material,
  currency,
}: {
  productId: string;
  material: MaterialRow;
  currency: string;
}) {
  const [name, setName] = useState(material.name);
  const [price, setPrice] = useState(rateToMajor(material.rate_per_cm2));
  const [active, setActive] = useState(material.active);
  return (
    <EditRow
      productId={productId}
      build={() => {
        const ratePerCm2 = rateFromMajor(price);
        if (name.trim() === "") {
          return "Enter a name.";
        }
        return ratePerCm2 === null
          ? PRICE_HELP
          : { material: { id: material.id, name, ratePerCm2, active } };
      }}
    >
      <Field wide label="Material" value={name} onChange={setName} />
      <Field label={`${currency} per cm²`} value={price} onChange={setPrice} />
      <ActiveBox active={active} onChange={setActive} />
    </EditRow>
  );
}

export function OptionEditRow({
  productId,
  option,
  currency,
}: {
  productId: string;
  option: OptionRow;
  currency: string;
}) {
  const [label, setLabel] = useState(option.label);
  const [price, setPrice] = useState(rateToMajor(option.price_per_unit));
  const [active, setActive] = useState(option.active);
  return (
    <EditRow
      productId={productId}
      build={() => {
        const pricePerUnit = rateFromMajor(price);
        if (label.trim() === "") {
          return "Enter a name.";
        }
        return pricePerUnit === null
          ? PRICE_HELP
          : { option: { id: option.id, label, pricePerUnit, active } };
      }}
    >
      <Field wide label={`Extra (${option.group_key})`} value={label} onChange={setLabel} />
      <Field label={`${currency} per item`} value={price} onChange={setPrice} />
      <ActiveBox active={active} onChange={setActive} />
    </EditRow>
  );
}

export function TierEditRow({ productId, tier }: { productId: string; tier: TierRow }) {
  const [minQty, setMinQty] = useState(String(tier.min_qty));
  const [percent, setPercent] = useState(percentFromBasisPoints(tier.discount_bp));
  return (
    <EditRow
      productId={productId}
      build={() => {
        const discountBp = basisPointsFromPercent(percent);
        if (!/^[1-9]\d{0,6}$/.test(minQty.trim())) {
          return "Enter a whole quantity of 1 or more.";
        }
        return discountBp === null || discountBp > 9000
          ? "Enter a discount from 0 to 90%."
          : { tier: { id: tier.id, minQty: Number(minQty), discountBp } };
      }}
    >
      <Field label="From quantity" value={minQty} onChange={setMinQty} />
      <Field label="Discount %" value={percent} onChange={setPercent} />
    </EditRow>
  );
}
