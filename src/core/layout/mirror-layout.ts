import { commandsToPathData } from "../fitting/glyph-font";
import type { DesignLayout, DrawItem, LaidOutPath } from "./layout-design";
import { mirrorPathCommands } from "./geometry";

function mirrorPath(path: LaidOutPath, pageWidthMm: number): LaidOutPath {
  const commands = mirrorPathCommands(path.commands, pageWidthMm);
  return {
    ...path,
    commands,
    pathMm: commandsToPathData(commands),
  };
}

function mirrorItem(item: DrawItem, pageWidthMm: number): DrawItem {
  if (item.kind === "image") {
    return {
      ...item,
      xMm: pageWidthMm - item.xMm - item.wMm,
      rotation: -item.rotation,
      flipX: !item.flipX,
    };
  }
  return mirrorPath(item, pageWidthMm);
}

/** Horizontal flip of a finished layout. Proofs stay unmirrored; production uses this. */
export function mirrorLayout(layout: DesignLayout): DesignLayout {
  const pageWidthMm = layout.pageWidthMm;
  const trimCommands = mirrorPathCommands(layout.trimCommands, pageWidthMm);
  const bleedCommands = mirrorPathCommands(layout.bleedCommands, pageWidthMm);
  return {
    ...layout,
    background: layout.background
      ? mirrorPath(layout.background, pageWidthMm)
      : null,
    items: layout.items.map((item) => mirrorItem(item, pageWidthMm)),
    trimCommands,
    trimPathMm: commandsToPathData(trimCommands),
    bleedCommands,
    bleedPathMm: commandsToPathData(bleedCommands),
  };
}
