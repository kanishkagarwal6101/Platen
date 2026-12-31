"use client";

import { useState, type ReactNode } from "react";
import {
  MaterialEditRow,
  OptionEditRow,
  TierEditRow,
  type MaterialRow,
  type OptionRow,
  type TierRow,
} from "@/components/admin/catalogue-rows";

export function ProductEditor({
  productId,
  name,
  active,
  configJson,
  currency,
  materials,
  options,
  tiers,
}: {
  productId: string;
  name: string;
  active: boolean;
  configJson: string;
  currency: string;
  materials: MaterialRow[];
  options: OptionRow[];
  tiers: TierRow[];
}) {
  const [productName, setProductName] = useState(name);
  const [productActive, setProductActive] = useState(active);
  const [config, setConfig] = useState(configJson);
  const [notice, setNotice] = useState<string | null>(null);

  async function saveProduct() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(config) as unknown;
    } catch {
      setNotice("Config must be valid JSON.");
      return;
    }
    const response = await fetch(`/api/v1/admin/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product: { name: productName, active: productActive, config: parsed },
      }),
    });
    if (!response.ok) {
      setNotice("Could not save the product. Existing jobs keep their snapshot.");
      return;
    }
    window.location.reload();
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="grid gap-3 glass p-5 sm:p-6">
        <label className="text-sm">
          Name
          <input
            className="mt-1 field w-full"
            value={productName}
            onChange={(event) => setProductName(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={productActive}
            onChange={(event) => setProductActive(event.target.checked)}
          />
          Active
        </label>
        <label className="text-sm">
          Config JSON
          <textarea
            className="mt-1 min-h-48 w-full field font-mono text-xs"
            value={config}
            onChange={(event) => setConfig(event.target.value)}
          />
        </label>
        <p className="text-sm text-muted">
          Saving raises config_version. Existing jobs keep their own snapshot.
        </p>
        <button
          type="button"
          onClick={() => void saveProduct()}
          className="btn btn-primary"
        >
          Save product
        </button>
        {notice ? <p className="text-sm text-danger">{notice}</p> : null}
      </section>
      <p className="text-sm text-muted">
        New prices apply to new quotes and to carts that are not paid yet. Paid orders keep
        the price they were sold at.
      </p>
      <CatalogueSection title="Materials">
        {materials.map((material) => (
          <MaterialEditRow
            key={material.id}
            productId={productId}
            material={material}
            currency={currency}
          />
        ))}
      </CatalogueSection>
      <CatalogueSection title="Extras">
        {options.map((option) => (
          <OptionEditRow
            key={option.id}
            productId={productId}
            option={option}
            currency={currency}
          />
        ))}
      </CatalogueSection>
      <CatalogueSection title="Volume discounts">
        {tiers.map((tier) => (
          <TierEditRow key={tier.id} productId={productId} tier={tier} />
        ))}
      </CatalogueSection>
    </div>
  );
}

function CatalogueSection({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <section className="glass p-5 sm:p-6">
      <h3 className="text-lg">{title}</h3>
      {children.length > 0 ? (
        <ul className="mt-3 grid gap-3">{children}</ul>
      ) : (
        <p className="mt-2 text-sm text-muted">None for this product.</p>
      )}
    </section>
  );
}
