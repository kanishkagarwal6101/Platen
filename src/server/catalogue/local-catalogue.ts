import { parseProductConfig } from "@/core/catalogue/product-config";
import type { CatalogueSnapshot } from "./types";

/**
 * Offline copy of supabase/seed.sql. Used only when Supabase is not configured.
 * Live shops read the database; these ids match the seed so shared URLs stay valid.
 */
export function localCatalogueSnapshot(): CatalogueSnapshot {
  return {
    source: "local-seed",
    settings: { currency: "INR", vatRateBp: 2000 },
    divisions: [
      division({
        id: "11111111-1111-4111-8111-000000000001",
        slug: "labels-stickers",
        name: "Labels & stickers",
        code: "LABELS",
        description: "Custom labels and stickers in any size from 20 mm.",
        sortOrder: 1,
        product: {
          id: "22222222-2222-4222-8222-000000000001",
          slug: "labels-stickers",
          name: "Custom labels",
          config: parseProductConfig({
            code: "LABELS",
            size: {
              minW: 20,
              maxW: 300,
              minH: 20,
              maxH: 300,
              defaultW: 50,
              defaultH: 50,
              presets: [
                { label: "50 × 50", w: 50, h: 50 },
                { label: "80 × 50", w: 80, h: 50 },
                { label: "100 × 100", w: 100, h: 100 },
              ],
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
            setupFee: 50000,
            baseRate: 4000000,
          }),
          materials: [
            material("33333333-3333-4333-8333-000000000101", "White vinyl", 160000, "#F4F4F2"),
            material("33333333-3333-4333-8333-000000000102", "Clear vinyl", 190000, "#D9E2E4"),
          ],
          options: [
            option("44444444-4444-4444-8444-000000000101", "finish", "Matt", 0, true),
            option("44444444-4444-4444-8444-000000000102", "finish", "Gloss", 200000, false),
          ],
        },
      }),
      division({
        id: "11111111-1111-4111-8111-000000000002",
        slug: "race-event-numbers",
        name: "Race & event numbers",
        code: "RACE",
        description: "Pin-on race numbers with optional variable names and numbers.",
        sortOrder: 2,
        product: {
          id: "22222222-2222-4222-8222-000000000002",
          slug: "race-event-numbers",
          name: "Race numbers",
          config: parseProductConfig({
            code: "RACE-NUMBERS",
            size: {
              minW: 100,
              maxW: 300,
              minH: 100,
              maxH: 250,
              defaultW: 210,
              defaultH: 148,
              presets: [
                { label: "A5 210 × 148", w: 210, h: 148 },
                { label: "A4 297 × 210", w: 297, h: 210 },
              ],
            },
            shapes: ["rect"],
            orientation: true,
            quantity: { min: 1, max: 10000 },
            print: {
              bleedMm: 3,
              safeMm: 8,
              dpi: 300,
              colourMode: "cmyk",
              mirror: false,
              cutLine: false,
              keepouts: [
                { anchor: "tl", dx: 6, dy: 6, w: 10, h: 10 },
                { anchor: "tr", dx: 6, dy: 6, w: 10, h: 10 },
                { anchor: "bl", dx: 6, dy: 6, w: 10, h: 10 },
                { anchor: "br", dx: 6, dy: 6, w: 10, h: 10 },
              ],
            },
            variableData: true,
            setupFee: 0,
            baseRate: 25000000,
          }),
          materials: [
            material("33333333-3333-4333-8333-000000000201", "Tyvek", 90000, "#F7F7F4"),
            material("33333333-3333-4333-8333-000000000202", "Coated card", 140000, "#EFE8D8"),
          ],
          options: [
            option("44444444-4444-4444-8444-000000000201", "pins", "No pins", 0, true),
            option("44444444-4444-4444-8444-000000000202", "pins", "Safety pins", 3000000, false),
          ],
        },
      }),
      division({
        id: "11111111-1111-4111-8111-000000000003",
        slug: "mtb-boards",
        name: "MTB boards",
        code: "MTB",
        description: "Handlebar race boards with cable-tie keep-outs.",
        sortOrder: 3,
        product: {
          id: "22222222-2222-4222-8222-000000000003",
          slug: "mtb-boards",
          name: "MTB boards",
          config: parseProductConfig({
            code: "MTB-BOARDS",
            size: {
              minW: 120,
              maxW: 300,
              minH: 120,
              maxH: 250,
              defaultW: 200,
              defaultH: 180,
              presets: [
                { label: "200 × 180", w: 200, h: 180 },
                { label: "250 × 200", w: 250, h: 200 },
              ],
            },
            shapes: ["rect", "rounded"],
            orientation: true,
            quantity: { min: 1, max: 10000 },
            print: {
              bleedMm: 3,
              safeMm: 8,
              dpi: 300,
              colourMode: "cmyk",
              mirror: false,
              cutLine: false,
              keepouts: [
                { anchor: "tl", dx: 8, dy: 8, w: 14, h: 10 },
                { anchor: "tr", dx: 8, dy: 8, w: 14, h: 10 },
                { anchor: "bl", dx: 8, dy: 8, w: 14, h: 10 },
                { anchor: "br", dx: 8, dy: 8, w: 14, h: 10 },
              ],
            },
            variableData: true,
            setupFee: 0,
            baseRate: 28000000,
          }),
          materials: [
            material("33333333-3333-4333-8333-000000000301", "Corrugated plastic", 110000, "#E8EEF0"),
            material("33333333-3333-4333-8333-000000000302", "Aluminium composite", 240000, "#C5CDD0"),
          ],
          options: [
            option("44444444-4444-4444-8444-000000000301", "ties", "No ties", 0, true),
            option("44444444-4444-4444-8444-000000000302", "ties", "Cable ties", 1500000, false),
          ],
        },
      }),
      division({
        id: "11111111-1111-4111-8111-000000000004",
        slug: "stamps",
        name: "Stamps",
        code: "STAMP",
        description: "Rubber stamps, one colour, with a mirrored production file.",
        sortOrder: 4,
        product: {
          id: "22222222-2222-4222-8222-000000000004",
          slug: "stamps",
          name: "Rubber stamps",
          config: parseProductConfig({
            code: "STAMPS",
            size: {
              minW: 20,
              maxW: 100,
              minH: 10,
              maxH: 80,
              defaultW: 60,
              defaultH: 40,
              presets: [
                { label: "60 × 40", w: 60, h: 40 },
                { label: "40 × 40", w: 40, h: 40 },
              ],
            },
            shapes: ["rect", "rounded"],
            orientation: true,
            quantity: { min: 1, max: 10000 },
            print: {
              bleedMm: 0,
              safeMm: 1,
              dpi: 600,
              colourMode: "mono",
              mirror: true,
              cutLine: false,
              keepouts: [],
            },
            variableData: false,
            setupFee: 0,
            baseRate: 600000000,
          }),
          materials: [
            material("33333333-3333-4333-8333-000000000401", "Rubber die", 10000000, "#2A2A2A"),
            material("33333333-3333-4333-8333-000000000402", "Pre-inked pad", 12000000, "#1A1A1A"),
          ],
          options: [
            option("44444444-4444-4444-8444-000000000401", "mount", "Wood mount", 0, true),
            option("44444444-4444-4444-8444-000000000402", "mount", "Self-inking", 25000000, false),
          ],
        },
      }),
      division({
        id: "11111111-1111-4111-8111-000000000005",
        slug: "trophies",
        name: "Trophies",
        code: "TROPHY",
        description: "Engraved trophy plates, including CSV name lists.",
        sortOrder: 5,
        product: {
          id: "22222222-2222-4222-8222-000000000005",
          slug: "trophies",
          name: "Trophy plates",
          config: parseProductConfig({
            code: "TROPHIES",
            size: {
              minW: 30,
              maxW: 200,
              minH: 15,
              maxH: 200,
              defaultW: 80,
              defaultH: 40,
              presets: [
                { label: "80 × 40", w: 80, h: 40 },
                { label: "100 × 50", w: 100, h: 50 },
              ],
            },
            shapes: ["rect", "rounded"],
            orientation: true,
            quantity: { min: 1, max: 10000 },
            print: {
              bleedMm: 0,
              safeMm: 2,
              dpi: 600,
              colourMode: "mono",
              mirror: false,
              cutLine: false,
              keepouts: [],
            },
            variableData: true,
            setupFee: 0,
            baseRate: 400000000,
          }),
          materials: [
            material("33333333-3333-4333-8333-000000000501", "Brushed gold laminate", 8000000, "#C4A35A"),
            material("33333333-3333-4333-8333-000000000502", "Brushed silver laminate", 8000000, "#B8BFC2"),
          ],
          options: [
            option("44444444-4444-4444-8444-000000000501", "fixing", "Self-adhesive", 0, true),
            option("44444444-4444-4444-8444-000000000502", "fixing", "Screw holes", 2000000, false),
          ],
        },
      }),
      division({
        id: "11111111-1111-4111-8111-000000000006",
        slug: "laser-cut-work",
        name: "Laser-cut work",
        code: "LASER",
        description: "Laser-cut and engraved pieces with a cut line.",
        sortOrder: 6,
        product: {
          id: "22222222-2222-4222-8222-000000000006",
          slug: "laser-cut-work",
          name: "Laser-cut work",
          config: parseProductConfig({
            code: "LASER-CUT",
            size: {
              minW: 30,
              maxW: 600,
              minH: 30,
              maxH: 400,
              defaultW: 150,
              defaultH: 100,
              presets: [
                { label: "150 × 100", w: 150, h: 100 },
                { label: "200 × 200", w: 200, h: 200 },
              ],
            },
            shapes: ["rect", "rounded", "ellipse"],
            orientation: true,
            quantity: { min: 1, max: 10000 },
            print: {
              bleedMm: 0,
              safeMm: 3,
              dpi: 300,
              colourMode: "mono",
              mirror: false,
              cutLine: true,
              keepouts: [],
            },
            variableData: false,
            setupFee: 150000,
            baseRate: 18000000,
          }),
          materials: [
            material("33333333-3333-4333-8333-000000000601", "Birch plywood 3 mm", 220000, "#D7B48A"),
            material("33333333-3333-4333-8333-000000000602", "Cast acrylic 3 mm", 310000, "#E8F0F2"),
          ],
          options: [
            option("44444444-4444-4444-8444-000000000601", "finish", "Cut only", 0, true),
            option("44444444-4444-4444-8444-000000000602", "finish", "Cut and engrave", 4000000, false),
          ],
        },
      }),
    ],
  };
}

const SEED_TIERS = [
  { minQty: 100, discountBp: 1000 },
  { minQty: 250, discountBp: 1500 },
  { minQty: 500, discountBp: 2000 },
  { minQty: 1000, discountBp: 3000 },
];

function material(
  id: string,
  name: string,
  ratePerCm2: number,
  swatch: string,
) {
  return { id, name, ratePerCm2, swatch };
}

function option(
  id: string,
  groupKey: string,
  label: string,
  pricePerUnit: number,
  isDefault: boolean,
) {
  return { id, groupKey, label, pricePerUnit, isDefault };
}

function division(input: {
  id: string;
  slug: string;
  name: string;
  code: string;
  description: string;
  sortOrder: number;
  product: {
    id: string;
    slug: string;
    name: string;
    config: ReturnType<typeof parseProductConfig>;
    materials: ReturnType<typeof material>[];
    options: ReturnType<typeof option>[];
  };
}): CatalogueSnapshot["divisions"][number] {
  return {
    id: input.id,
    slug: input.slug,
    name: input.name,
    code: input.code,
    description: input.description,
    sortOrder: input.sortOrder,
    product: {
      id: input.product.id,
      slug: input.product.slug,
      name: input.product.name,
      divisionId: input.id,
      config: input.product.config,
      configVersion: 1,
      materials: input.product.materials,
      options: input.product.options,
      tiers: SEED_TIERS.map((tier) => ({ ...tier })),
    },
  };
}
