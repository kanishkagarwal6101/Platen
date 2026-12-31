import { aspectRatio, aspectWithinOnePercent, type SizeMm } from "../preflight/upload-checks";
import type { Design, DesignTrim } from "./design";

export const UPLOAD_ELEMENT_ID = "uploaded-artwork";

export type UploadArtSize =
  /** PDFs carry a real page size, so trim-size and bleed-size files can be told apart. */
  | { kind: "physical"; wMm: number; hMm: number }
  /** Pixels and SVG units only give proportions. */
  | { kind: "proportions"; w: number; h: number };

function aspectError(actual: SizeMm, expected: SizeMm): number {
  const target = aspectRatio(expected);
  return Math.abs(aspectRatio(actual) - target) / target;
}

/**
 * An uploaded file expressed as a one-image design, so layoutDesign() stays the
 * only source of positioned shapes for uploads as well (SPEC §8).
 */
export function uploadDesign(args: {
  assetId: string;
  trim: DesignTrim;
  bleedMm: number;
  art: UploadArtSize;
}): Design {
  const trim: SizeMm = { wMm: args.trim.w, hMm: args.trim.h };
  const page: SizeMm = {
    wMm: trim.wMm + args.bleedMm * 2,
    hMm: trim.hMm + args.bleedMm * 2,
  };
  const art: SizeMm =
    args.art.kind === "physical"
      ? { wMm: args.art.wMm, hMm: args.art.hMm }
      : { wMm: args.art.w, hMm: args.art.h };

  const fitsTrim = aspectWithinOnePercent(art, trim);
  const fitsPage = aspectWithinOnePercent(art, page);
  let includesBleed: boolean;
  if (fitsTrim && fitsPage && args.art.kind === "physical") {
    includesBleed = Math.abs(art.wMm - page.wMm) < Math.abs(art.wMm - trim.wMm);
  } else {
    // A tie means a square piece. Using trim never crops what the customer sent.
    includesBleed = aspectError(art, page) + 1e-9 < aspectError(art, trim);
  }

  const box = includesBleed ? page : trim;
  let wMm = box.wMm;
  let hMm = box.hMm;
  // Within 1% the file fills the box: a hairline of white at the cut would be
  // visible, a sub-1% stretch is not. Anything further off keeps its proportions.
  if (!aspectWithinOnePercent(art, box)) {
    const scale = Math.min(box.wMm / art.wMm, box.hMm / art.hMm);
    wMm = art.wMm * scale;
    hMm = art.hMm * scale;
  }

  return {
    schema: 1,
    trim: args.trim,
    background: { colour: null },
    elements: [
      {
        id: UPLOAD_ELEMENT_ID,
        name: "Uploaded artwork",
        type: "image",
        assetId: args.assetId,
        x: (trim.wMm - wMm) / 2,
        y: (trim.hMm - hMm) / 2,
        w: wMm,
        h: hMm,
        rotation: 0,
      },
    ],
  };
}
