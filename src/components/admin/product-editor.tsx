"use client";

import { useState } from "react";

type Material = {
  id: string;
  name: string;
  rate_per_cm2: number;
  active: boolean;
};
type Option = {
  id: string;
  label: string;
  price_per_unit: number;
  active: boolean;
};
type Tier = { id: string; min_qty: number; discount_bp: number };

export function ProductEditor({
  productId,
  name,
  active,
  configJson,
  materials,
  options,
  tiers,
}: {
  productId: string;
  name: string;
  active: boolean;
  configJson: string;
  materials: Material[];
  options: Option[];
  tiers: Tier[];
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

  async function saveMaterial(material: Material) {
    await fetch(`/api/v1/admin/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        material: {
          id: material.id,
          name: material.name,
          ratePerCm2: material.rate_per_cm2,
          active: material.active,
        },
      }),
    });
    window.location.reload();
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="grid gap-3 border border-ink/15 bg-surface p-4">
        <label className="text-sm">
          Name
          <input
            className="mt-1 h-11 w-full border border-ink/20 px-2"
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
            className="mt-1 min-h-48 w-full border border-ink/20 p-2 font-mono text-xs"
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
          className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
        >
          Save product
        </button>
        {notice ? <p className="text-sm text-danger">{notice}</p> : null}
      </section>
      <section className="border border-ink/15 bg-surface p-4">
        <h3 className="text-lg">Materials</h3>
        <ul className="mt-3 grid gap-3">
          {materials.map((material) => (
            <li key={material.id} className="text-sm">
              {material.name} · {material.rate_per_cm2} / cm² ·{" "}
              {material.active ? "active" : "inactive"}
              <button
                type="button"
                className="ml-3 underline"
                onClick={() =>
                  void saveMaterial({ ...material, active: !material.active })
                }
              >
                Toggle active
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="border border-ink/15 bg-surface p-4">
        <h3 className="text-lg">Options</h3>
        <ul className="mt-3 grid gap-2 text-sm">
          {options.map((option) => (
            <li key={option.id}>
              {option.label} · {option.price_per_unit} ·{" "}
              {option.active ? "active" : "inactive"}
            </li>
          ))}
        </ul>
      </section>
      <section className="border border-ink/15 bg-surface p-4">
        <h3 className="text-lg">Tiers</h3>
        <ul className="mt-3 grid gap-2 text-sm">
          {tiers.map((tier) => (
            <li key={tier.id}>
              {tier.min_qty}+ · {tier.discount_bp} bp
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
