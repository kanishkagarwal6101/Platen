/**
 * Formula RGB → CMYK, with no ICC profile (D-15).
 * Channels are 0–1, matching pdf-lib's `cmyk()`.
 */
export type Cmyk = {
  c: number;
  m: number;
  y: number;
  k: number;
};

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalised = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalised)) {
    throw new Error(`Expected a 6-digit hex colour, got ${hex}`);
  }
  return {
    r: Number.parseInt(normalised.slice(0, 2), 16) / 255,
    g: Number.parseInt(normalised.slice(2, 4), 16) / 255,
    b: Number.parseInt(normalised.slice(4, 6), 16) / 255,
  };
}

export function rgbToCmyk(r: number, g: number, b: number): Cmyk {
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) {
    return { c: 0, m: 0, y: 0, k: 1 };
  }
  return {
    c: (1 - r - k) / (1 - k),
    m: (1 - g - k) / (1 - k),
    y: (1 - b - k) / (1 - k),
    k,
  };
}

export function hexToCmyk(hex: string): Cmyk {
  const { r, g, b } = hexToRgb(hex);
  return rgbToCmyk(r, g, b);
}
