export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_DECODED_PIXELS = 40_000_000;

export type DetectedKind =
  | "pdf"
  | "png"
  | "jpeg"
  | "svg"
  | "ai-pdf"
  | "ai-manual"
  | "unknown";

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  if (bytes.length < signature.length) {
    return false;
  }
  return signature.every((value, index) => bytes[index] === value);
}

function asciiPrefix(bytes: Uint8Array, length: number): string {
  const slice = bytes.subarray(0, Math.min(bytes.length, length));
  return new TextDecoder("latin1").decode(slice);
}

/** Trust the bytes, never the filename (SPEC §7.5). */
export function detectUploadKind(bytes: Uint8Array): DetectedKind {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) {
    return "pdf";
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "png";
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return "jpeg";
  }
  const head = asciiPrefix(bytes, 256).trimStart();
  if (head.startsWith("<svg") || head.startsWith("<?xml")) {
    if (head.includes("<svg") || asciiPrefix(bytes, 2048).includes("<svg")) {
      return "svg";
    }
  }
  // Illustrator files saved without PDF compatibility are not %PDF.
  if (head.startsWith("%!PS") || head.includes("Adobe Illustrator")) {
    return "ai-manual";
  }
  return "unknown";
}

export function readPngSize(
  bytes: Uint8Array,
): { widthPx: number; heightPx: number } | undefined {
  if (bytes.length < 24) {
    return undefined;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    widthPx: view.getUint32(16),
    heightPx: view.getUint32(20),
  };
}

export function readJpegSize(
  bytes: Uint8Array,
): { widthPx: number; heightPx: number } | undefined {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === undefined) {
      return undefined;
    }
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    const length = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      const heightPx = ((bytes[offset + 5] ?? 0) << 8) | (bytes[offset + 6] ?? 0);
      const widthPx = ((bytes[offset + 7] ?? 0) << 8) | (bytes[offset + 8] ?? 0);
      return { widthPx, heightPx };
    }
    offset += 2 + length;
  }
  return undefined;
}

export function pixelsWithinLimit(widthPx: number, heightPx: number): boolean {
  return widthPx > 0 && heightPx > 0 && widthPx * heightPx <= MAX_DECODED_PIXELS;
}
