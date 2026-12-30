/** Scale every coordinate in millimetre path data into PDF points. */
export function scalePathData(pathMm: string, scale: number): string {
  return pathMm.replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, (token) =>
    (Number(token) * scale).toFixed(3),
  );
}
