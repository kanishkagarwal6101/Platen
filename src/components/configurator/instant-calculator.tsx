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
  heading: Heading = "h2",
}: {
  products: ProductView[];
  shop: ShopView;
  /** "h1" when the calculator is the whole page. */
  heading?: "h1" | "h2";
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
      <section className="glass p-5 sm:p-6">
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
    <section className="glass p-5 sm:p-8">
      <Heading className="text-3xl text-ink sm:text-4xl">Get a price now</Heading>
      <p className="mt-2 text-muted">No account needed. VAT is always included.</p>
      <div
        role="group"
        aria-label="Product"
        className="scroll-quiet -mx-1 mt-6 flex gap-1 overflow-x-auto p-1"
      >
        {products.map((row) => (
          <button
            key={row.slug}
            type="button"
            aria-pressed={row.slug === product.slug}
            className="tab min-h-11"
            onClick={() => selectProduct(row.slug)}
          >
            {row.divisionName}
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <SetupPreview
          widthMm={
            Number.isInteger(liveJob.widthMm) && liveJob.widthMm > 0
              ? liveJob.widthMm
              : product.config.size.defaultW
          }
          heightMm={
            Number.isInteger(liveJob.heightMm) && liveJob.heightMm > 0
              ? liveJob.heightMm
              : product.config.size.defaultH
          }
          shape={liveJob.shape}
          config={product.config}
        />
        <div className="grid content-start gap-4">
          <div className="grid grid-cols-2 gap-4">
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
            <div>
              <label className="text-sm text-muted" htmlFor="calc-material">
                Material
              </label>
              <select
                id="calc-material"
                className="field mt-1 w-full"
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
            </div>
            <NumberField
              id="calc-qty"
              label="Quantity"
              value={qtyText}
              error={issues.find((issue) => issue.field === "quantity")?.message}
              onChange={setQtyText}
            />
          </div>
          <PricePanel
            nested
            priced={priced}
            quantity={Number.isInteger(liveJob.quantity) ? liveJob.quantity : 1}
            currency={shop.currency}
            vatRateBp={shop.vatRateBp}
            onSwitchQuantity={(quantity) => setQtyText(String(quantity))}
          />
          <Link href={configureHref} className="btn btn-primary min-h-12">
            Continue with this
          </Link>
        </div>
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
        className="mt-1 field w-full"
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
