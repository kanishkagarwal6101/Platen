import type { Design, DesignElement } from "./design";
import { parseDesign } from "./design";

export type TemplateDesign = Design;

/**
 * Templates store positions as fractions of the safe area so one template
 * works at any product size (SPEC §7.1).
 */
export function applyTemplate(
  template: unknown,
  trim: Design["trim"],
  safeMm: number,
): Design {
  const parsed = parseDesign(template);
  const safeW = Math.max(1, trim.w - safeMm * 2);
  const safeH = Math.max(1, trim.h - safeMm * 2);
  const radius =
    parsed.trim.radius !== undefined
      ? parsed.trim.radius * Math.min(trim.w, trim.h)
      : trim.radius;

  const elements: DesignElement[] = parsed.elements.map((element) => ({
    ...element,
    x: safeMm + element.x * safeW,
    y: safeMm + element.y * safeH,
    w: element.w * safeW,
    h: element.h * safeH,
  }));

  const nextRadius = trim.shape === "rounded" ? (trim.radius ?? radius) : undefined;
  return {
    schema: 1,
    trim: {
      w: trim.w,
      h: trim.h,
      shape: trim.shape,
      ...(nextRadius !== undefined ? { radius: nextRadius } : {}),
    },
    background: parsed.background,
    elements,
  };
}

export function placeholderTexts(design: Design): Record<string, string> {
  const placeholders: Record<string, string> = {};
  for (const element of design.elements) {
    if (element.type === "text") {
      placeholders[element.id] = element.text;
    }
  }
  return placeholders;
}
