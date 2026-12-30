"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  defaultJobConfig,
  jobConfigToQuery,
  sizeRangeIssues,
  type JobConfig,
} from "@/core/catalogue/job-config";
import { priceConfiguredJob } from "@/core/pricing/configure";
import type { ProductView, ShopView } from "@/lib/catalogue-view";
import { PricePanel } from "./price-panel";
import { SetupPreview } from "./setup-preview";

export function InstantCalculator({
  products,
  shop,
}: {
  products: ProductView[];
  shop: ShopView;
}) {
  const first = products[0];
  const [slug, setSlug] = useState(first?.slug ?? "");
  const product = products.find((row) => row.slug === slug) ?? first;
  const initial = product
    ? defaultJobConfig(product.config, product.materials, product.options)
    : undefined;
  const [job, setJob] = useState<JobConfig | undefined>(initial);
  const [widthText, setWidthText] = useState(String(initial?.widthMm ?? ""));
  const [heightText, setHeightText] = useState(String(initial?.heightMm ?? ""));
  const [qtyText, setQtyText] = useState(String(initial?.quantity ?? 1));

  function selectProduct(nextSlug: string) {
    const next = products.find((row) => row.slug === nextSlug);
    if (!next) {
      return;
    }
    const nextJob = defaultJobConfig(next.config, next.materials, next.options);
    setSlug(nextSlug);
    setJob(nextJob);
    setWidthText(String(nextJob.widthMm));
    setHeightText(String(nextJob.heightMm));
    setQtyText(String(nextJob.quantity));
  }

  const liveJob = useMemo(() => {
    if (!job) {
      return undefined;
    }
    return {
      ...job,
      widthMm: Number(widthText),
      heightMm: Number(heightText),
      quantity: Number(qtyText),
    };
  }, [job, widthText, heightText, qtyText]);

  if (!product || !liveJob) {
    return (
      <section className="border border-ink/15 bg-surface p-4">
        <h2 className="text-xl text-ink">Instant price</h2>
        <p className="mt-2 text-muted">No products are available to price yet.</p>
      </section>
    );
  }

  const issues = sizeRangeIssues(
    product.config,
    liveJob.widthMm,
    liveJob.heightMm,
    liveJob.quantity,
  );
  const priced = priceConfiguredJob({
    config: product.config,
    job: liveJob,
    materials: product.materials,
    options: product.options,
    tiers: product.tiers,
    vatRateBp: shop.vatRateBp,
  });
  const configureHref = `/products/${product.slug}?${jobConfigToQuery({
    ...liveJob,
    widthMm: Number.isInteger(liveJob.widthMm) ? liveJob.widthMm : product.config.size.defaultW,
    heightMm: Number.isInteger(liveJob.heightMm) ? liveJob.heightMm : product.config.size.defaultH,
    quantity: Number.isInteger(liveJob.quantity) ? liveJob.quantity : 1,
  })}`;

  return (
    <section className="border border-ink/15 bg-surface p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.16em] text-muted">
            Instant price
          </p>
          <h2 className="mt-1 text-2xl text-ink">Price a job without signing in</h2>
        </div>
        <Link href={configureHref} className="text-sm text-ink underline">
          Open full configurator
        </Link>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.8fr)]">
        <div className="grid gap-3">
          <label className="text-sm text-muted" htmlFor="calc-product">
            Product
          </label>
          <select
            id="calc-product"
            className="h-11 rounded-[3px] border border-ink/20 bg-surface px-3"
            value={product.slug}
            onChange={(event) => selectProduct(event.target.value)}
          >
            {products.map((row) => (
              <option key={row.slug} value={row.slug}>
                {row.divisionName}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              id="calc-w"
              label="Width (mm)"
              value={widthText}
              error={issues.find((issue) => issue.field === "widthMm")?.message}
              onChange={setWidthText}
            />
            <NumberField
              id="calc-h"
              label="Height (mm)"
              value={heightText}
              error={issues.find((issue) => issue.field === "heightMm")?.message}
              onChange={setHeightText}
            />
          </div>
          <label className="text-sm text-muted" htmlFor="calc-material">
            Material
          </label>
          <select
            id="calc-material"
            className="h-11 rounded-[3px] border border-ink/20 bg-surface px-3"
            value={liveJob.materialId}
            onChange={(event) =>
              setJob({ ...liveJob, materialId: event.target.value })
            }
          >
            {product.materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.name}
              </option>
            ))}
          </select>
          <NumberField
            id="calc-qty"
            label="Quantity"
            value={qtyText}
            error={issues.find((issue) => issue.field === "quantity")?.message}
            onChange={setQtyText}
          />
          <SetupPreview
            widthMm={
              Number.isInteger(liveJob.widthMm)
                ? liveJob.widthMm
                : product.config.size.defaultW
            }
            heightMm={
              Number.isInteger(liveJob.heightMm)
                ? liveJob.heightMm
                : product.config.size.defaultH
            }
            shape={liveJob.shape}
            config={product.config}
          />
        </div>
        <PricePanel
          priced={priced}
          quantity={Number.isInteger(liveJob.quantity) ? liveJob.quantity : 1}
          currency={shop.currency}
          vatRateBp={shop.vatRateBp}
          onSwitchQuantity={(quantity) => setQtyText(String(quantity))}
        />
      </div>
    </section>
  );
}

function NumberField({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm text-muted">
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="mt-1 h-11 w-full rounded-[3px] border border-ink/20 bg-surface px-3"
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
