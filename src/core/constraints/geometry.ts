import type { Keepout } from "../catalogue/product-config";
import type { DesignElement, DesignTrim } from "../layout/design";
import { rotatePointClockwise, type PointMm } from "../layout/geometry";

export type RectMm = {
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
};

const EPS = 1e-6;

export function elementCorners(element: DesignElement): PointMm[] {
  const corners: PointMm[] = [
    { xMm: element.x, yMm: element.y },
    { xMm: element.x + element.w, yMm: element.y },
    { xMm: element.x + element.w, yMm: element.y + element.h },
    { xMm: element.x, yMm: element.y + element.h },
  ];
  if (element.rotation === 0) {
    return corners;
  }
  const centre = {
    xMm: element.x + element.w / 2,
    yMm: element.y + element.h / 2,
  };
  return corners.map((corner) =>
    rotatePointClockwise(corner, centre, element.rotation),
  );
}

export function keepoutRect(
  keepout: Keepout,
  trimW: number,
  trimH: number,
): RectMm {
  switch (keepout.anchor) {
    case "tl":
      return { xMm: keepout.dx, yMm: keepout.dy, wMm: keepout.w, hMm: keepout.h };
    case "tr":
      return {
        xMm: trimW - keepout.dx - keepout.w,
        yMm: keepout.dy,
        wMm: keepout.w,
        hMm: keepout.h,
      };
    case "bl":
      return {
        xMm: keepout.dx,
        yMm: trimH - keepout.dy - keepout.h,
        wMm: keepout.w,
        hMm: keepout.h,
      };
    case "br":
      return {
        xMm: trimW - keepout.dx - keepout.w,
        yMm: trimH - keepout.dy - keepout.h,
        wMm: keepout.w,
        hMm: keepout.h,
      };
  }
}

export function pointInRect(point: PointMm, rect: RectMm): boolean {
  return (
    point.xMm >= rect.xMm - EPS &&
    point.xMm <= rect.xMm + rect.wMm + EPS &&
    point.yMm >= rect.yMm - EPS &&
    point.yMm <= rect.yMm + rect.hMm + EPS
  );
}

export function safeInsetRect(trim: DesignTrim, safeMm: number): RectMm {
  return {
    xMm: safeMm,
    yMm: safeMm,
    wMm: Math.max(0, trim.w - safeMm * 2),
    hMm: Math.max(0, trim.h - safeMm * 2),
  };
}

/**
 * SPEC §7.3: rect and rounded use the inset rectangle; rounded also checks
 * corner arcs. Ellipse uses the ellipse equation of the safe area.
 */
export function pointInSafeArea(
  point: PointMm,
  trim: DesignTrim,
  safeMm: number,
): boolean {
  if (trim.shape === "ellipse") {
    const rx = trim.w / 2 - safeMm;
    const ry = trim.h / 2 - safeMm;
    if (rx <= 0 || ry <= 0) {
      return false;
    }
    const nx = (point.xMm - trim.w / 2) / rx;
    const ny = (point.yMm - trim.h / 2) / ry;
    return nx * nx + ny * ny <= 1 + EPS;
  }

  const inset = safeInsetRect(trim, safeMm);
  if (!pointInRect(point, inset)) {
    return false;
  }

  if (trim.shape !== "rounded") {
    return true;
  }

  const radius = Math.max(0, (trim.radius ?? 0) - safeMm);
  if (radius <= 0) {
    return true;
  }

  const left = inset.xMm;
  const top = inset.yMm;
  const right = inset.xMm + inset.wMm;
  const bottom = inset.yMm + inset.hMm;
  const inLeft = point.xMm < left + radius;
  const inRight = point.xMm > right - radius;
  const inTop = point.yMm < top + radius;
  const inBottom = point.yMm > bottom - radius;
  if ((inLeft || inRight) && (inTop || inBottom)) {
    const cx = inLeft ? left + radius : right - radius;
    const cy = inTop ? top + radius : bottom - radius;
    const dx = point.xMm - cx;
    const dy = point.yMm - cy;
    return dx * dx + dy * dy <= radius * radius + EPS;
  }
  return true;
}

export function rectsOverlap(a: RectMm, b: RectMm): boolean {
  return (
    a.xMm < b.xMm + b.wMm - EPS &&
    a.xMm + a.wMm > b.xMm + EPS &&
    a.yMm < b.yMm + b.hMm - EPS &&
    a.yMm + a.hMm > b.yMm + EPS
  );
}

function orient(a: PointMm, b: PointMm, c: PointMm): number {
  return (b.xMm - a.xMm) * (c.yMm - a.yMm) - (b.yMm - a.yMm) * (c.xMm - a.xMm);
}

function onSegment(a: PointMm, b: PointMm, c: PointMm): boolean {
  return (
    Math.min(a.xMm, b.xMm) - EPS <= c.xMm &&
    c.xMm <= Math.max(a.xMm, b.xMm) + EPS &&
    Math.min(a.yMm, b.yMm) - EPS <= c.yMm &&
    c.yMm <= Math.max(a.yMm, b.yMm) + EPS
  );
}

function segmentsIntersect(
  a: PointMm,
  b: PointMm,
  c: PointMm,
  d: PointMm,
): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (o1 * o2 < 0 && o3 * o4 < 0) {
    return true;
  }
  if (Math.abs(o1) <= EPS && onSegment(a, b, c)) return true;
  if (Math.abs(o2) <= EPS && onSegment(a, b, d)) return true;
  if (Math.abs(o3) <= EPS && onSegment(c, d, a)) return true;
  if (Math.abs(o4) <= EPS && onSegment(c, d, b)) return true;
  return false;
}

export function pointInPolygon(point: PointMm, polygon: readonly PointMm[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (!pi || !pj) {
      continue;
    }
    const intersect =
      pi.yMm > point.yMm !== pj.yMm > point.yMm &&
      point.xMm <
        ((pj.xMm - pi.xMm) * (point.yMm - pi.yMm)) / (pj.yMm - pi.yMm + 0) +
          pi.xMm;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

/** True when a keep-out rectangle meets the rotated element, not only its corners. */
export function polygonOverlapsRect(
  polygon: readonly PointMm[],
  rect: RectMm,
): boolean {
  const rectCorners: PointMm[] = [
    { xMm: rect.xMm, yMm: rect.yMm },
    { xMm: rect.xMm + rect.wMm, yMm: rect.yMm },
    { xMm: rect.xMm + rect.wMm, yMm: rect.yMm + rect.hMm },
    { xMm: rect.xMm, yMm: rect.yMm + rect.hMm },
  ];
  if (polygon.some((point) => pointInRect(point, rect))) {
    return true;
  }
  if (rectCorners.some((point) => pointInPolygon(point, polygon))) {
    return true;
  }
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (!a || !b) {
      continue;
    }
    for (let j = 0; j < rectCorners.length; j += 1) {
      const c = rectCorners[j];
      const d = rectCorners[(j + 1) % rectCorners.length];
      if (c && d && segmentsIntersect(a, b, c, d)) {
        return true;
      }
    }
  }
  return false;
}
