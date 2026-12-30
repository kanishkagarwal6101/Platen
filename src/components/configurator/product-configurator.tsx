"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  jobConfigToQuery,
  sizeRangeIssues,
  type JobConfig,
} from "@/core/catalogue/job-config";
import type { Shape } from "@/core/catalogue/product-config";
import { priceConfiguredJob } from "@/core/pricing/configure";
import type { ProductView, ShopView } from "@/lib/catalogue-view";
import { PricePanel } from "./price-panel";
import { SetupPreview } from "./setup-preview";

export function ProductConfigurator({
  product,
  shop,
  initialJob,
}: {
  product: ProductView;
  shop: ShopView;
  initialJob: JobConfig;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [job, setJob] = useState<JobConfig>(initialJob);
  const [widthText, setWidthText] = useState(String(initialJob.widthMm));
  const [heightText, setHeightText] = useState(String(initialJob.heightMm));
  const [qtyText, setQtyText] = useState(String(initialJob.quantity));

  const issues = sizeRangeIssues(
    product.config,
    Number(widthText),
    Number(heightText),
    Number(qtyText),
  );
  const widthIssue = issues.find((issue) => issue.field === "widthMm");
  const heightIssue = issues.find((issue) => issue.field === "heightMm");
  const qtyIssue = issues.find((issue) => issue.field === "quantity");

  const priced = useMemo(
    () =>
      priceConfiguredJob({
        config: product.config,
        job: {
          ...job,
          widthMm: Number(widthText),
          heightMm: Number(heightText),
          quantity: Number(qtyText),
        },
        materials: product.materials,
        options: product.options,
        tiers: product.tiers,
        vatRateBp: shop.vatRateBp,
      }),
    [job, widthText, heightText, qtyText, product, shop.vatRateBp],
  );

  function commit(next: JobConfig, nextWidth = widthText, nextHeight = heightText, nextQty = qtyText) {
    setJob(next);
    const queryJob: JobConfig = {
      ...next,
      widthMm: Number.isInteger(Number(nextWidth)) ? Number(nextWidth) : next.widthMm,
      heightMm: Number.isInteger(Number(nextHeight)) ? Number(nextHeight) : next.heightMm,
      quantity: Number.isInteger(Number(nextQty)) ? Number(nextQty) : next.quantity,
    };
    router.replace(`${pathname}?${jobConfigToQuery(queryJob)}`, { scroll: false });
  }

  function groupedOptions() {
    const groups = new Map<string, typeof product.options>();
    for (const option of product.options) {
      const list = groups.get(option.groupKey) ?? [];
      list.push(option);
      groups.set(option.groupKey, list);
    }
    return [...groups.entries()];
  }

  const previewW = Number.isInteger(Number(widthText)) ? Number(widthText) : job.widthMm;
  const previewH = Number.isInteger(Number(heightText)) ? Number(heightText) : job.heightMm;
  const designHref = `/design/draft?product=${encodeURIComponent(product.slug)}&${jobConfigToQuery({
    ...job,
    widthMm: previewW,
    heightMm: previewH,
    quantity: Number.isInteger(Number(qtyText)) ? Number(qtyText) : job.quantity,
  })}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)]">
      <div className="flex flex-col gap-4">
        <SetupPreview
          widthMm={previewW}
          heightMm={previewH}
          shape={job.shape}
          config={product.config}
        />
        <form
          className="border border-ink/15 bg-surface p-4"
          onSubmit={(event) => event.preventDefault()}
        >
          <h2 className="text-lg text-ink">Configuration</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              id="width"
              label="Width (mm)"
              value={widthText}
              error={widthIssue?.message}
              onChange={(value) => {
                setWidthText(value);
                commit(job, value, heightText, qtyText);
              }}
            />
            <Field
              id="height"
              label="Height (mm)"
              value={heightText}
              error={heightIssue?.message}
              onChange={(value) => {
                setHeightText(value);
                commit(job, widthText, value, qtyText);
              }}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.config.size.presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="h-11 rounded-[3px] border border-ink/20 px-3 text-sm"
                onClick={() => {
                  setWidthText(String(preset.w));
                  setHeightText(String(preset.h));
                  commit(
                    { ...job, widthMm: preset.w, heightMm: preset.h },
                    String(preset.w),
                    String(preset.h),
                    qtyText,
                  );
                }}
              >
                {preset.label}
              </button>
            ))}
            {product.config.orientation ? (
              <button
                type="button"
                className="h-11 rounded-[3px] border border-ink/20 px-3 text-sm"
                onClick={() => {
                  const nextW = heightText;
                  const nextH = widthText;
                  setWidthText(nextW);
                  setHeightText(nextH);
                  commit(
                    {
                      ...job,
                      orientation:
                        job.orientation === "swapped" ? "as-specified" : "swapped",
                    },
                    nextW,
                    nextH,
                    qtyText,
                  );
                }}
              >
                Swap orientation
              </button>
            ) : null}
          </div>

          {product.config.shapes.length > 1 ? (
            <fieldset className="mt-4">
              <legend className="text-sm text-muted">Shape</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.config.shapes.map((shape) => (
                  <label
                    key={shape}
                    className="inline-flex h-11 items-center gap-2 rounded-[3px] border border-ink/20 px-3 text-sm"
                  >
                    <input
                      type="radio"
                      name="shape"
                      checked={job.shape === shape}
                      onChange={() => commit({ ...job, shape: shape as Shape })}
                    />
                    {shape}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          <fieldset className="mt-4">
            <legend className="text-sm text-muted">Material</legend>
            <div className="mt-2 grid gap-2">
              {product.materials.map((material) => (
                <label
                  key={material.id}
                  className="flex min-h-11 items-center gap-3 rounded-[3px] border border-ink/20 px-3 text-sm"
                >
                  <input
                    type="radio"
                    name="material"
                    checked={job.materialId === material.id}
                    onChange={() => commit({ ...job, materialId: material.id })}
                  />
                  <span
                    className="h-4 w-4 border border-ink/20"
                    style={{ background: material.swatch ?? "#eef0ef" }}
                    aria-hidden
                  />
                  {material.name}
                </label>
              ))}
            </div>
          </fieldset>

          {groupedOptions().map(([group, options]) => (
            <fieldset key={group} className="mt-4">
              <legend className="text-sm capitalize text-muted">{group}</legend>
              <div className="mt-2 grid gap-2">
                {options.map((option) => (
                  <label
                    key={option.id}
                    className="flex min-h-11 items-center gap-3 rounded-[3px] border border-ink/20 px-3 text-sm"
                  >
                    <input
                      type="radio"
                      name={group}
                      checked={job.optionIds.includes(option.id)}
                      onChange={() => {
                        const kept = job.optionIds.filter((id) => {
                          const current = product.options.find((row) => row.id === id);
                          return current?.groupKey !== group;
                        });
                        commit({ ...job, optionIds: [...kept, option.id] });
                      }}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <div className="mt-4">
            <Field
              id="quantity"
              label="Quantity"
              value={qtyText}
              error={qtyIssue?.message}
              onChange={(value) => {
                setQtyText(value);
                commit(job, widthText, heightText, value);
              }}
            />
          </div>
        </form>
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
        <PricePanel
          priced={priced}
          quantity={Number(qtyText) || job.quantity}
          currency={shop.currency}
          vatRateBp={shop.vatRateBp}
          onSwitchQuantity={(quantity) => {
            setQtyText(String(quantity));
            commit(job, widthText, heightText, String(quantity));
          }}
        />
        <a
          href={designHref}
          className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
        >
          Design this job
        </a>
        <a
          href={`${designHref}&upload=1`}
          className="inline-flex h-11 items-center justify-center rounded-[3px] border border-ink/20 px-4 text-sm"
        >
          Upload artwork
        </a>
        <p className="text-sm text-muted">
          Visitors can configure, price, and design without an account. Saving or
          uploading needs sign-in. The draft stays in this browser.
        </p>
      </div>
    </div>
  );
}

function Field({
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
        className="mt-1 h-11 w-full rounded-[3px] border border-ink/20 bg-surface px-3 text-ink"
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
