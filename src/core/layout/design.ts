import { z } from "zod";

const hexColour = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Expected a 6-digit hex colour");

export const designShapeSchema = z.enum(["rect", "rounded", "ellipse"]);

export const designTrimSchema = z.object({
  w: z.number().positive(),
  h: z.number().positive(),
  shape: designShapeSchema,
  radius: z.number().nonnegative().optional(),
});

const baseElementSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  x: z.number(),
  y: z.number(),
  w: z.number().positive(),
  h: z.number().positive(),
  rotation: z.number(),
  locked: z.boolean().optional(),
});

export const textElementSchema = baseElementSchema.extend({
  type: z.literal("text"),
  text: z.string(),
  field: z.string().min(1).optional(),
  fontId: z.string().min(1),
  colour: hexColour,
  align: z.enum(["left", "centre", "right"]),
  fit: z.object({
    minPt: z.number().positive(),
    maxPt: z.number().positive(),
    tracking: z.number(),
    minTracking: z.number(),
  }),
});

export const imageElementSchema = baseElementSchema.extend({
  type: z.literal("image"),
  assetId: z.string().min(1),
});

export const shapeElementSchema = baseElementSchema.extend({
  type: z.literal("shape"),
  kind: z.enum(["rect", "ellipse", "line"]),
  colour: hexColour,
});

export const designElementSchema = z.discriminatedUnion("type", [
  textElementSchema,
  imageElementSchema,
  shapeElementSchema,
]);

export const designSchema = z.object({
  schema: z.literal(1),
  trim: designTrimSchema,
  background: z.object({
    colour: hexColour.nullable(),
  }),
  elements: z.array(designElementSchema),
});

export type Design = z.infer<typeof designSchema>;
export type DesignTrim = z.infer<typeof designTrimSchema>;
export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type DesignElement = z.infer<typeof designElementSchema>;

export function parseDesign(value: unknown): Design {
  return designSchema.parse(value);
}
