import "server-only";

import { applyTemplate } from "@/core/layout/apply-template";
import type { Design } from "@/core/layout/design";
import { SEED_TEMPLATES } from "@/core/layout/seed-templates";
import type { PrintEngineRules } from "@/server/rendering/print-engine";

export type GallerySampleRender = {
  fileName: string;
  design: Design;
  rules: PrintEngineRules;
};

function templateById(id: string) {
  const found = SEED_TEMPLATES.find((row) => row.id === id);
  if (!found) {
    throw new Error(`Missing seed template ${id}`);
  }
  return found;
}

function withText(design: Design, replacements: Record<string, string>): Design {
  return {
    ...design,
    elements: design.elements.map((element) => {
      if (element.type !== "text") {
        return element;
      }
      const next = replacements[element.id];
      return next ? { ...element, text: next } : element;
    }),
  };
}

function fromTemplate(args: {
  templateId: string;
  trim: Design["trim"];
  safeMm: number;
  replacements?: Record<string, string>;
}): Design {
  const applied = applyTemplate(
    templateById(args.templateId).design,
    args.trim,
    args.safeMm,
  );
  return args.replacements ? withText(applied, args.replacements) : applied;
}

/**
 * Customer-facing gallery rasters. Stamps stay unmirrored so the sample reads
 * the way a proof does; production files are mirrored later.
 */
export const GALLERY_SAMPLE_RENDERS: readonly GallerySampleRender[] = [
  {
    fileName: "labels-50.png",
    design: fromTemplate({
      templateId: "66666666-6666-4666-8666-000000000102",
      trim: { w: 50, h: 50, shape: "ellipse" },
      safeMm: 2,
    }),
    rules: {
      bleedMm: 2,
      dpi: 150,
      colourMode: "cmyk",
      mirror: false,
      cutLine: false,
    },
  },
  {
    fileName: "race-a5.png",
    design: fromTemplate({
      templateId: "66666666-6666-4666-8666-000000000201",
      trim: { w: 210, h: 148, shape: "rect" },
      safeMm: 8,
      replacements: { name: "SAMPLE" },
    }),
    rules: {
      bleedMm: 3,
      dpi: 120,
      colourMode: "cmyk",
      mirror: false,
      cutLine: false,
    },
  },
  {
    fileName: "mtb-200.png",
    design: fromTemplate({
      templateId: "66666666-6666-4666-8666-000000000301",
      trim: { w: 200, h: 180, shape: "rounded", radius: 12 },
      safeMm: 8,
    }),
    rules: {
      bleedMm: 3,
      dpi: 120,
      colourMode: "cmyk",
      mirror: false,
      cutLine: false,
    },
  },
  {
    fileName: "stamp-60.png",
    design: fromTemplate({
      templateId: "66666666-6666-4666-8666-000000000401",
      trim: { w: 60, h: 40, shape: "rect" },
      safeMm: 1,
    }),
    rules: {
      bleedMm: 0,
      dpi: 200,
      colourMode: "mono",
      mirror: false,
      cutLine: false,
    },
  },
  {
    fileName: "trophy-80.png",
    design: fromTemplate({
      templateId: "66666666-6666-4666-8666-000000000501",
      trim: { w: 80, h: 40, shape: "rect" },
      safeMm: 2,
      replacements: { name: "SAMPLE" },
    }),
    rules: {
      bleedMm: 0,
      dpi: 200,
      colourMode: "mono",
      mirror: false,
      cutLine: false,
    },
  },
  {
    fileName: "laser-150.png",
    design: fromTemplate({
      templateId: "66666666-6666-4666-8666-000000000601",
      trim: { w: 150, h: 100, shape: "rect" },
      safeMm: 3,
    }),
    rules: {
      bleedMm: 0,
      dpi: 120,
      colourMode: "mono",
      mirror: false,
      cutLine: false,
    },
  },
];
