import type { Design, DesignElement, DesignTrim } from "../layout/design";
import type { ConstraintRules } from "./validate-design";
import { elementIsPrintable } from "./validate-design";
import { safeInsetRect } from "./geometry";

function withBox(
  element: DesignElement,
  box: { x: number; y: number; w: number; h: number; rotation: number },
): DesignElement {
  return { ...element, ...box };
}

/**
 * Binary-search from the last valid pose toward the proposed pose.
 * Dragging, resizing, and rotating stop at the last printable position.
 */
export function clampElementPose(
  previous: DesignElement,
  proposed: DesignElement,
  trim: DesignTrim,
  rules: ConstraintRules,
): DesignElement {
  if (elementIsPrintable(proposed, trim, rules)) {
    return proposed;
  }
  if (!elementIsPrintable(previous, trim, rules)) {
    return scaleElementToFit(proposed, trim, rules);
  }

  let low = 0;
  let high = 1;
  let best = previous;
  for (let i = 0; i < 18; i += 1) {
    const mid = (low + high) / 2;
    const candidate = withBox(proposed, {
      x: previous.x + (proposed.x - previous.x) * mid,
      y: previous.y + (proposed.y - previous.y) * mid,
      w: previous.w + (proposed.w - previous.w) * mid,
      h: previous.h + (proposed.h - previous.h) * mid,
      rotation:
        previous.rotation + (proposed.rotation - previous.rotation) * mid,
    });
    if (elementIsPrintable(candidate, trim, rules)) {
      best = candidate;
      low = mid;
    } else {
      high = mid;
    }
  }
  return best;
}

export function scaleElementToFit(
  element: DesignElement,
  trim: DesignTrim,
  rules: ConstraintRules,
): DesignElement {
  if (elementIsPrintable(element, trim, rules)) {
    return element;
  }
  const safe = safeInsetRect(trim, rules.safeMm);
  const maxW = Math.max(4, safe.wMm);
  const maxH = Math.max(4, safe.hMm);
  let next: DesignElement = {
    ...element,
    w: Math.min(element.w, maxW),
    h: Math.min(element.h, maxH),
    rotation: 0,
  };
  next = {
    ...next,
    x: Math.min(Math.max(next.x, safe.xMm), safe.xMm + safe.wMm - next.w),
    y: Math.min(Math.max(next.y, safe.yMm), safe.yMm + safe.hMm - next.h),
  };

  for (let i = 0; i < 24; i += 1) {
    if (elementIsPrintable(next, trim, rules)) {
      return next;
    }
    const w = Math.max(4, next.w * 0.9);
    const h = Math.max(4, next.h * 0.9);
    next = {
      ...next,
      w,
      h,
      x: safe.xMm + (safe.wMm - w) / 2,
      y: safe.yMm + (safe.hMm - h) / 2,
      rotation: 0,
    };
  }
  return next;
}

export function fitDesignToTrim(
  design: Design,
  trim: DesignTrim,
  rules: ConstraintRules,
): { design: Design; scaledIds: string[] } {
  const scaledIds: string[] = [];
  const elements = design.elements.map((element) => {
    const next = scaleElementToFit(element, trim, rules);
    if (
      next.x !== element.x ||
      next.y !== element.y ||
      next.w !== element.w ||
      next.h !== element.h ||
      next.rotation !== element.rotation
    ) {
      scaledIds.push(element.id);
    }
    return next;
  });
  return {
    design: { ...design, trim, elements },
    scaledIds,
  };
}
