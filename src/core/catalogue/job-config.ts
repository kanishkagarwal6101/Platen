import { z } from "zod";
import type { ProductConfig, Shape } from "./product-config";
import { shapeSchema } from "./product-config";

export type CatalogueMaterial = {
  id: string;
  name: string;
  ratePerCm2: number;
  swatch: string | null;
};

export type CatalogueOption = {
  id: string;
  groupKey: string;
  label: string;
  pricePerUnit: number;
  isDefault: boolean;
};

export type CatalogueTier = {
  minQty: number;
  discountBp: number;
};

export type JobConfig = {
  widthMm: number;
  heightMm: number;
  quantity: number;
  materialId: string;
  optionIds: string[];
  shape: Shape;
  orientation: "as-specified" | "swapped";
};

export type SizeRangeIssue = {
  field: "widthMm" | "heightMm" | "quantity";
  message: string;
};

const intFromQuery = z.coerce.number().int();

export function defaultOptionIds(options: readonly CatalogueOption[]): string[] {
  const groups = new Map<string, CatalogueOption[]>();
  for (const option of options) {
    const list = groups.get(option.groupKey) ?? [];
    list.push(option);
    groups.set(option.groupKey, list);
  }
  const ids: string[] = [];
  for (const list of groups.values()) {
    const chosen = list.find((option) => option.isDefault) ?? list[0];
    if (chosen) {
      ids.push(chosen.id);
    }
  }
  return ids;
}

export function defaultJobConfig(
  config: ProductConfig,
  materials: readonly CatalogueMaterial[],
  options: readonly CatalogueOption[],
): JobConfig {
  const material = materials[0];
  if (!material) {
    throw new Error("Product has no materials");
  }
  return {
    widthMm: config.size.defaultW,
    heightMm: config.size.defaultH,
    quantity: Math.max(config.quantity.min, 1),
    materialId: material.id,
    optionIds: defaultOptionIds(options),
    shape: config.shapes[0] ?? "rect",
    orientation: "as-specified",
  };
}

export function sizeRangeIssues(
  config: ProductConfig,
  widthMm: number,
  heightMm: number,
  quantity: number,
): SizeRangeIssue[] {
  const issues: SizeRangeIssue[] = [];
  if (
    !Number.isInteger(widthMm) ||
    widthMm < config.size.minW ||
    widthMm > config.size.maxW
  ) {
    issues.push({
      field: "widthMm",
      message: `Width must be a whole number from ${config.size.minW} to ${config.size.maxW} mm.`,
    });
  }
  if (
    !Number.isInteger(heightMm) ||
    heightMm < config.size.minH ||
    heightMm > config.size.maxH
  ) {
    issues.push({
      field: "heightMm",
      message: `Height must be a whole number from ${config.size.minH} to ${config.size.maxH} mm.`,
    });
  }
  if (
    !Number.isInteger(quantity) ||
    quantity < config.quantity.min ||
    quantity > config.quantity.max
  ) {
    issues.push({
      field: "quantity",
      message: `Quantity must be a whole number from ${config.quantity.min} to ${config.quantity.max}.`,
    });
  }
  return issues;
}

export function optionsRateFor(
  options: readonly CatalogueOption[],
  optionIds: readonly string[],
): number {
  const selected = new Set(optionIds);
  return options
    .filter((option) => selected.has(option.id))
    .reduce((sum, option) => sum + option.pricePerUnit, 0);
}

export function parseJobConfigQuery(
  query: Record<string, string | string[] | undefined>,
  fallback: JobConfig,
  allowedShapes: readonly Shape[],
): JobConfig {
  const read = (key: string): string | undefined => {
    const value = query[key];
    return Array.isArray(value) ? value[0] : value;
  };

  const width = intFromQuery.safeParse(read("w"));
  const height = intFromQuery.safeParse(read("h"));
  const quantity = intFromQuery.safeParse(read("qty"));
  const shapeParsed = shapeSchema.safeParse(read("shape"));
  const materialId = read("material") ?? fallback.materialId;
  const optionRaw = read("opt");
  // An empty value means "no extras"; only a missing one means "use the defaults".
  const optionIds = optionRaw !== undefined
    ? optionRaw.split(",").filter((id) => id.length > 0)
    : fallback.optionIds;
  const orientation =
    read("orient") === "swapped" ? "swapped" : fallback.orientation;
  const shape =
    shapeParsed.success && allowedShapes.includes(shapeParsed.data)
      ? shapeParsed.data
      : fallback.shape;

  return {
    widthMm: width.success ? width.data : fallback.widthMm,
    heightMm: height.success ? height.data : fallback.heightMm,
    quantity: quantity.success ? quantity.data : fallback.quantity,
    materialId,
    optionIds,
    shape,
    orientation,
  };
}

/**
 * A saved job reopened for editing. Everything the customer chose comes back,
 * including paid extras, because saving again writes this configuration.
 */
export function storedJobConfig(
  config: unknown,
  quantity: number,
  fallback: JobConfig,
  allowedShapes: readonly Shape[],
): JobConfig {
  const record =
    config && typeof config === "object" ? (config as Record<string, unknown>) : {};
  const text = (key: string): string | undefined =>
    typeof record[key] === "string" || typeof record[key] === "number"
      ? String(record[key])
      : undefined;
  return parseJobConfigQuery(
    {
      w: text("widthMm"),
      h: text("heightMm"),
      qty: String(quantity),
      material: text("materialId"),
      shape: text("shape"),
      orient: text("orientation"),
      opt: Array.isArray(record.optionIds)
        ? record.optionIds.filter((id): id is string => typeof id === "string").join(",")
        : undefined,
    },
    fallback,
    allowedShapes,
  );
}

export function jobConfigToQuery(job: JobConfig): string {
  const params = new URLSearchParams();
  params.set("w", String(job.widthMm));
  params.set("h", String(job.heightMm));
  params.set("qty", String(job.quantity));
  params.set("material", job.materialId);
  params.set("shape", job.shape);
  params.set("opt", job.optionIds.join(","));
  if (job.orientation === "swapped") {
    params.set("orient", "swapped");
  }
  return params.toString();
}
