import type { Design } from "@/core/layout/design";
import type { PrintEngineRules } from "@/server/rendering/print-engine";

export const SAMPLE_RACE_DESIGN: Design = {
  schema: 1,
  trim: { w: 210, h: 148, shape: "rect" },
  background: { colour: "#F4F1EA" },
  elements: [
    {
      id: "number",
      name: "Number",
      type: "text",
      text: "1042",
      field: "number",
      x: 15,
      y: 34,
      w: 180,
      h: 80,
      rotation: 0,
      fontId: "jost-bold",
      colour: "#16191A",
      align: "centre",
      fit: { minPt: 60, maxPt: 400, tracking: 0, minTracking: -0.04 },
    },
    {
      id: "label",
      name: "Label",
      type: "text",
      text: "PHASE 3",
      x: 15,
      y: 122,
      w: 180,
      h: 14,
      rotation: 0,
      fontId: "jost-bold",
      colour: "#BF3608",
      align: "centre",
      fit: { minPt: 8, maxPt: 18, tracking: 0, minTracking: -0.02 },
    },
  ],
};

export const SAMPLE_RACE_RULES: PrintEngineRules = {
  bleedMm: 3,
  dpi: 300,
  colourMode: "cmyk",
  mirror: false,
  cutLine: false,
};

export const SAMPLE_STAMP_DESIGN: Design = {
  schema: 1,
  trim: { w: 60, h: 40, shape: "rect" },
  background: { colour: "#FFFFFF" },
  elements: [
    {
      id: "line",
      name: "Line",
      type: "text",
      text: "PLATEN",
      x: 4,
      y: 12,
      w: 52,
      h: 16,
      rotation: 0,
      fontId: "special-elite",
      colour: "#000000",
      align: "centre",
      fit: { minPt: 8, maxPt: 22, tracking: 0, minTracking: -0.02 },
    },
  ],
};

export const SAMPLE_STAMP_RULES: PrintEngineRules = {
  bleedMm: 0,
  dpi: 600,
  colourMode: "mono",
  mirror: true,
  cutLine: false,
};

export const SAMPLE_LABEL_DESIGN: Design = {
  schema: 1,
  trim: { w: 50, h: 50, shape: "ellipse" },
  background: { colour: "#EEF0EF" },
  elements: [
    {
      id: "title",
      name: "Title",
      type: "text",
      text: "BATCH 01",
      x: 6,
      y: 18,
      w: 38,
      h: 14,
      rotation: 0,
      fontId: "jost-bold",
      colour: "#16191A",
      align: "centre",
      fit: { minPt: 6, maxPt: 14, tracking: 0, minTracking: -0.04 },
    },
  ],
};

export const SAMPLE_LABEL_RULES: PrintEngineRules = {
  bleedMm: 2,
  dpi: 300,
  colourMode: "cmyk",
  mirror: false,
  cutLine: true,
};
