import { z } from "zod";

export const shapeSchema = z.enum(["rect", "rounded", "ellipse"]);
export type Shape = z.infer<typeof shapeSchema>;

export const keepoutSchema = z.object({
  anchor: z.enum(["tl", "tr", "bl", "br"]),
  dx: z.number(),
  dy: z.number(),
  w: z.number(),
  h: z.number(),
});
export type Keepout = z.infer<typeof keepoutSchema>;

export const productConfigSchema = z.object({
  code: z.string().min(1),
  size: z.object({
    minW: z.number().int(),
    maxW: z.number().int(),
    minH: z.number().int(),
    maxH: z.number().int(),
    defaultW: z.number().int(),
    defaultH: z.number().int(),
    presets: z.array(
      z.object({
        label: z.string(),
        w: z.number().int(),
        h: z.number().int(),
      }),
    ),
  }),
  shapes: z.array(shapeSchema).min(1),
  orientation: z.boolean(),
  quantity: z.object({
    min: z.number().int(),
    max: z.number().int(),
  }),
  print: z.object({
    bleedMm: z.number(),
    safeMm: z.number(),
    dpi: z.number().int(),
    colourMode: z.enum(["cmyk", "mono"]),
    mirror: z.boolean(),
    cutLine: z.boolean(),
    keepouts: z.array(keepoutSchema),
  }),
  variableData: z.boolean(),
  setupFee: z.number().int().nonnegative(),
  baseRate: z.number().int().nonnegative(),
});

export type ProductConfig = z.infer<typeof productConfigSchema>;

export function parseProductConfig(value: unknown): ProductConfig {
  return productConfigSchema.parse(value);
}
