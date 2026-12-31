import { describe, expect, it } from "vitest";
import { parseProductConfig } from "@/core/catalogue/product-config";
import {
  defaultJobConfig,
  jobConfigToQuery,
  parseJobConfigQuery,
  sizeRangeIssues,
  storedJobConfig,
} from "@/core/catalogue/job-config";

const config = parseProductConfig({
  code: "LABELS",
  size: {
    minW: 20,
    maxW: 300,
    minH: 20,
    maxH: 300,
    defaultW: 50,
    defaultH: 50,
    presets: [{ label: "50 × 50", w: 50, h: 50 }],
  },
  shapes: ["rect", "rounded", "ellipse"],
  orientation: true,
  quantity: { min: 1, max: 10000 },
  print: {
    bleedMm: 2,
    safeMm: 2,
    dpi: 300,
    colourMode: "cmyk",
    mirror: false,
    cutLine: true,
    keepouts: [],
  },
  variableData: false,
  setupFee: 500,
  baseRate: 40000,
});

const materials = [
  { id: "mat-1", name: "White vinyl", ratePerCm2: 1600, swatch: "#fff" },
];
const options = [
  {
    id: "opt-1",
    groupKey: "finish",
    label: "Matt",
    pricePerUnit: 0,
    isDefault: true,
  },
];

describe("job config URL", () => {
  it("round-trips a shareable query", () => {
    const job = {
      ...defaultJobConfig(config, materials, options),
      widthMm: 80,
      heightMm: 50,
      quantity: 100,
    };
    const query = Object.fromEntries(new URLSearchParams(jobConfigToQuery(job)));
    expect(parseJobConfigQuery(query, defaultJobConfig(config, materials, options), config.shapes)).toEqual(
      job,
    );
  });

  it("reports the allowed range without rewriting the typed size", () => {
    const issues = sizeRangeIssues(config, 10, 50, 1);
    expect(issues[0]?.message).toContain("20");
    expect(issues[0]?.message).toContain("300");
  });

  it("brings paid extras back when a saved job is reopened", () => {
    const fallback = defaultJobConfig(config, materials, options);
    const stored = {
      widthMm: 80,
      heightMm: 50,
      materialId: "mat-1",
      optionIds: ["paid-lamination", "paid-foil"],
      shape: "ellipse",
      orientation: "swapped",
    };
    expect(storedJobConfig(stored, 250, fallback, config.shapes)).toEqual({
      ...stored,
      quantity: 250,
    });
  });

  it("keeps a choice of no extras instead of restoring the defaults", () => {
    const fallback = defaultJobConfig(config, materials, options);
    expect(storedJobConfig({ optionIds: [] }, 1, fallback, config.shapes).optionIds).toEqual([]);
    const query = Object.fromEntries(
      new URLSearchParams(jobConfigToQuery({ ...fallback, optionIds: [] })),
    );
    expect(parseJobConfigQuery(query, fallback, config.shapes).optionIds).toEqual([]);
  });
});
