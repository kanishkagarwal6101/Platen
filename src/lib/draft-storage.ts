import { z } from "zod";
import { designSchema, type Design } from "@/core/layout/design";
import type { JobConfig } from "@/core/catalogue/job-config";
import { shapeSchema } from "@/core/catalogue/product-config";

export const DRAFT_STORAGE_KEY = "platen.draft.v1";

const jobConfigSchema = z.object({
  widthMm: z.number(),
  heightMm: z.number(),
  quantity: z.number(),
  materialId: z.string(),
  optionIds: z.array(z.string()),
  shape: shapeSchema,
  orientation: z.enum(["as-specified", "swapped"]),
});

export const draftSchema = z.object({
  productSlug: z.string(),
  job: jobConfigSchema,
  design: designSchema,
  placeholders: z.record(z.string(), z.string()),
  artworkSource: z.enum(["designer", "upload"]),
  templateId: z.string().nullable(),
  updatedAt: z.string(),
});

export type LocalDraft = z.infer<typeof draftSchema>;

export function readLocalDraft(): LocalDraft | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = draftSchema.safeParse(JSON.parse(raw) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeLocalDraft(draft: {
  productSlug: string;
  job: JobConfig;
  design: Design;
  placeholders: Record<string, string>;
  artworkSource: "designer" | "upload";
  templateId: string | null;
}): void {
  const payload: LocalDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
}
