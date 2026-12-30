import type { ProductConfig, Shape } from "../catalogue/product-config";

export type StoredJobConfig = {
  widthMm: number;
  heightMm: number;
  quantity: number;
  materialId: string;
  optionIds: string[];
  shape?: Shape;
};

export type CatalogueOffer = {
  productActive: boolean;
  config: ProductConfig;
  materialIds: readonly string[];
  optionIds: readonly string[];
};

export type ReorderCompat =
  | { ok: true }
  | { ok: false; changes: string[] };

/**
 * SPEC §10: if size or material is no longer offered, the configurator opens
 * with the artwork loaded and the customer is told what changed.
 */
export function reorderCompatibility(
  stored: StoredJobConfig,
  offer: CatalogueOffer,
): ReorderCompat {
  const changes: string[] = [];
  if (!offer.productActive) {
    changes.push("This product is no longer offered.");
  }
  const { size, shapes, quantity } = offer.config;
  if (
    stored.widthMm < size.minW ||
    stored.widthMm > size.maxW ||
    stored.heightMm < size.minH ||
    stored.heightMm > size.maxH
  ) {
    changes.push(
      `Size ${stored.widthMm} × ${stored.heightMm} mm is outside the current range.`,
    );
  }
  if (stored.shape && !shapes.includes(stored.shape)) {
    changes.push(`Shape ${stored.shape} is no longer offered.`);
  }
  if (!offer.materialIds.includes(stored.materialId)) {
    changes.push("The saved material is no longer offered.");
  }
  for (const optionId of stored.optionIds) {
    if (!offer.optionIds.includes(optionId)) {
      changes.push("A saved option is no longer offered.");
      break;
    }
  }
  if (stored.quantity < quantity.min || stored.quantity > quantity.max) {
    changes.push(
      `Quantity must now be from ${quantity.min} to ${quantity.max}.`,
    );
  }
  if (changes.length > 0) {
    return { ok: false, changes };
  }
  return { ok: true };
}

export function readStoredJobConfig(
  config: unknown,
  quantity: number,
): StoredJobConfig {
  const record =
    config && typeof config === "object" ? (config as Record<string, unknown>) : {};
  const widthMm = typeof record.widthMm === "number" ? record.widthMm : 0;
  const heightMm = typeof record.heightMm === "number" ? record.heightMm : 0;
  const materialId = typeof record.materialId === "string" ? record.materialId : "";
  const optionIds = Array.isArray(record.optionIds)
    ? record.optionIds.filter((id): id is string => typeof id === "string")
    : [];
  const shape =
    record.shape === "rect" || record.shape === "rounded" || record.shape === "ellipse"
      ? record.shape
      : undefined;
  return { widthMm, heightMm, quantity, materialId, optionIds, shape };
}
