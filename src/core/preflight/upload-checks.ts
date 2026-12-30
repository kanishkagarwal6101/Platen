export type SizeMm = { wMm: number; hMm: number };

export type UploadCheckIssue = {
  code: string;
  message: string;
};

const ASPECT_TOLERANCE = 0.01;

export function aspectRatio(size: SizeMm): number {
  return size.wMm / size.hMm;
}

export function aspectWithinOnePercent(actual: SizeMm, expected: SizeMm): boolean {
  const a = aspectRatio(actual);
  const e = aspectRatio(expected);
  if (!Number.isFinite(a) || !Number.isFinite(e) || e === 0) {
    return false;
  }
  return Math.abs(a - e) / e <= ASPECT_TOLERANCE;
}

/** Artwork may match trim or trim-plus-bleed, within 1% (SPEC §7.5). */
export function matchesTrimOrBleed(
  actual: SizeMm,
  trim: SizeMm,
  bleedMm: number,
): boolean {
  const bleed = {
    wMm: trim.wMm + bleedMm * 2,
    hMm: trim.hMm + bleedMm * 2,
  };
  return (
    aspectWithinOnePercent(actual, trim) || aspectWithinOnePercent(actual, bleed)
  );
}

export function effectiveDpi(
  widthPx: number,
  heightPx: number,
  printed: SizeMm,
): number {
  const dpiX = widthPx / (printed.wMm / 25.4);
  const dpiY = heightPx / (printed.hMm / 25.4);
  return Math.min(dpiX, dpiY);
}
