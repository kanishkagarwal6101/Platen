import type { PathCommand } from "../fitting/glyph-font";

export type PointMm = { xMm: number; yMm: number };

/** Clockwise rotation in a y-down millimetre plane, around `centre`. */
export function rotatePointClockwise(
  point: PointMm,
  centre: PointMm,
  rotationDeg: number,
): PointMm {
  if (rotationDeg === 0) {
    return point;
  }
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.xMm - centre.xMm;
  const dy = point.yMm - centre.yMm;
  return {
    xMm: centre.xMm + dx * cos - dy * sin,
    yMm: centre.yMm + dx * sin + dy * cos,
  };
}

export function mapPathCommands(
  commands: readonly PathCommand[],
  mapPoint: (x: number, y: number) => { x: number; y: number },
): PathCommand[] {
  return commands.map((command) => {
    switch (command.type) {
      case "M": {
        const point = mapPoint(command.x, command.y);
        return { type: "M", x: point.x, y: point.y };
      }
      case "L": {
        const point = mapPoint(command.x, command.y);
        return { type: "L", x: point.x, y: point.y };
      }
      case "C": {
        const c1 = mapPoint(command.x1, command.y1);
        const c2 = mapPoint(command.x2, command.y2);
        const end = mapPoint(command.x, command.y);
        return {
          type: "C",
          x1: c1.x,
          y1: c1.y,
          x2: c2.x,
          y2: c2.y,
          x: end.x,
          y: end.y,
        };
      }
      case "Q": {
        const control = mapPoint(command.x1, command.y1);
        const end = mapPoint(command.x, command.y);
        return {
          type: "Q",
          x1: control.x,
          y1: control.y,
          x: end.x,
          y: end.y,
        };
      }
      case "Z":
        return { type: "Z" };
    }
  });
}

export function rotatePathCommands(
  commands: readonly PathCommand[],
  centre: PointMm,
  rotationDeg: number,
): PathCommand[] {
  if (rotationDeg === 0) {
    return [...commands];
  }
  return mapPathCommands(commands, (x, y) => {
    const rotated = rotatePointClockwise(
      { xMm: x, yMm: y },
      centre,
      rotationDeg,
    );
    return { x: rotated.xMm, y: rotated.yMm };
  });
}

export function mirrorPathCommands(
  commands: readonly PathCommand[],
  pageWidthMm: number,
): PathCommand[] {
  return mapPathCommands(commands, (x, y) => ({
    x: pageWidthMm - x,
    y,
  }));
}

const KAPPA = 0.5522847498307936;

export function rectPath(
  xMm: number,
  yMm: number,
  wMm: number,
  hMm: number,
): PathCommand[] {
  return [
    { type: "M", x: xMm, y: yMm },
    { type: "L", x: xMm + wMm, y: yMm },
    { type: "L", x: xMm + wMm, y: yMm + hMm },
    { type: "L", x: xMm, y: yMm + hMm },
    { type: "Z" },
  ];
}

export function ellipsePath(
  cxMm: number,
  cyMm: number,
  rxMm: number,
  ryMm: number,
): PathCommand[] {
  const ox = rxMm * KAPPA;
  const oy = ryMm * KAPPA;
  return [
    { type: "M", x: cxMm + rxMm, y: cyMm },
    {
      type: "C",
      x1: cxMm + rxMm,
      y1: cyMm - oy,
      x2: cxMm + ox,
      y2: cyMm - ryMm,
      x: cxMm,
      y: cyMm - ryMm,
    },
    {
      type: "C",
      x1: cxMm - ox,
      y1: cyMm - ryMm,
      x2: cxMm - rxMm,
      y2: cyMm - oy,
      x: cxMm - rxMm,
      y: cyMm,
    },
    {
      type: "C",
      x1: cxMm - rxMm,
      y1: cyMm + oy,
      x2: cxMm - ox,
      y2: cyMm + ryMm,
      x: cxMm,
      y: cyMm + ryMm,
    },
    {
      type: "C",
      x1: cxMm + ox,
      y1: cyMm + ryMm,
      x2: cxMm + rxMm,
      y2: cyMm + oy,
      x: cxMm + rxMm,
      y: cyMm,
    },
    { type: "Z" },
  ];
}

export function roundedRectPath(
  xMm: number,
  yMm: number,
  wMm: number,
  hMm: number,
  radiusMm: number,
): PathCommand[] {
  const r = Math.max(0, Math.min(radiusMm, wMm / 2, hMm / 2));
  if (r === 0) {
    return rectPath(xMm, yMm, wMm, hMm);
  }
  const k = r * KAPPA;
  const right = xMm + wMm;
  const bottom = yMm + hMm;
  return [
    { type: "M", x: xMm + r, y: yMm },
    { type: "L", x: right - r, y: yMm },
    {
      type: "C",
      x1: right - r + k,
      y1: yMm,
      x2: right,
      y2: yMm + r - k,
      x: right,
      y: yMm + r,
    },
    { type: "L", x: right, y: bottom - r },
    {
      type: "C",
      x1: right,
      y1: bottom - r + k,
      x2: right - r + k,
      y2: bottom,
      x: right - r,
      y: bottom,
    },
    { type: "L", x: xMm + r, y: bottom },
    {
      type: "C",
      x1: xMm + r - k,
      y1: bottom,
      x2: xMm,
      y2: bottom - r + k,
      x: xMm,
      y: bottom - r,
    },
    { type: "L", x: xMm, y: yMm + r },
    {
      type: "C",
      x1: xMm,
      y1: yMm + r - k,
      x2: xMm + r - k,
      y2: yMm,
      x: xMm + r,
      y: yMm,
    },
    { type: "Z" },
  ];
}

export function linePath(
  x1Mm: number,
  y1Mm: number,
  x2Mm: number,
  y2Mm: number,
): PathCommand[] {
  return [
    { type: "M", x: x1Mm, y: y1Mm },
    { type: "L", x: x2Mm, y: y2Mm },
  ];
}

export function trimShapePath(
  shape: "rect" | "rounded" | "ellipse",
  xMm: number,
  yMm: number,
  wMm: number,
  hMm: number,
  radiusMm: number | undefined,
): PathCommand[] {
  if (shape === "ellipse") {
    return ellipsePath(xMm + wMm / 2, yMm + hMm / 2, wMm / 2, hMm / 2);
  }
  if (shape === "rounded") {
    return roundedRectPath(xMm, yMm, wMm, hMm, radiusMm ?? 0);
  }
  return rectPath(xMm, yMm, wMm, hMm);
}
