import "server-only";

import type { Design } from "@/core/layout/design";
import { layoutDesign } from "@/core/layout/layout-design";
import { loadFontMap } from "@/server/fonts";
import type { PrintEngineRules } from "@/server/rendering/print-engine";
import { renderPrintPng } from "@/server/rendering/print-png";

function fontIdsFromDesign(design: Design): string[] {
  const ids = new Set<string>();
  for (const element of design.elements) {
    if (element.type === "text") {
      ids.add(element.fontId);
    }
  }
  return [...ids];
}

/** Raster a gallery sample with the same layoutDesign() path as print. */
export function renderGallerySamplePng(
  design: Design,
  rules: PrintEngineRules,
): Uint8Array {
  const laid = layoutDesign({
    design,
    fonts: loadFontMap(fontIdsFromDesign(design)),
    print: {
      bleedMm: rules.bleedMm,
      colourMode: rules.colourMode,
    },
  });
  if (!laid.ok) {
    throw new Error(laid.issues[0]?.message ?? "Gallery sample layout failed");
  }
  return renderPrintPng(laid.layout, rules.dpi).pngBytes;
}
