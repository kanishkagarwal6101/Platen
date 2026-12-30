"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Group,
  Image as KonvaImage,
  Layer,
  Path,
  Rect,
  Stage,
  Transformer,
} from "react-konva";
import type Konva from "konva";
import type { Design, DesignElement } from "@/core/layout/design";
import type { DesignLayout } from "@/core/layout/layout-design";
import type { ProductConfig } from "@/core/catalogue/product-config";
import { keepoutRect, safeInsetRect } from "@/core/constraints/geometry";
import { clampElementPose } from "@/core/constraints/fit-element";

type AssetPreview = {
  url: string;
  widthPx: number;
  heightPx: number;
};

export function KonvaCanvas({
  design,
  layout,
  config,
  selectedId,
  assets,
  onSelect,
  onChangeElement,
}: {
  design: Design;
  layout: DesignLayout | null;
  config: ProductConfig;
  selectedId: string | null;
  assets: Record<string, AssetPreview>;
  onSelect: (id: string | null) => void;
  onChangeElement: (element: DesignElement) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const nodeRefs = useRef<Record<string, Konva.Rect | null>>({});
  const [room, setRoom] = useState({ widthPx: 320, heightPx: 320, touch: false });

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) {
      return;
    }
    const observer = new ResizeObserver(() => {
      // Desktop fills the workspace pane. On phones the canvas takes at most half
      // the screen, so the tools under it stay reachable.
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      setRoom({
        widthPx: node.clientWidth,
        heightPx: wide ? node.clientHeight : window.innerHeight * 0.5,
        touch: window.matchMedia("(pointer: coarse)").matches,
      });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const pageW = layout?.pageWidthMm ?? design.trim.w + config.print.bleedMm * 2;
  const pageH = layout?.pageHeightMm ?? design.trim.h + config.print.bleedMm * 2;
  const pxPerMm = Math.max(0.1, Math.min(room.widthPx / pageW, room.heightPx / pageH));
  const widthPx = pageW * pxPerMm;
  const heightPx = pageH * pxPerMm;
  const bleed = config.print.bleedMm;
  const safe = safeInsetRect(design.trim, config.print.safeMm);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) {
      return;
    }
    const node = selectedId ? nodeRefs.current[selectedId] : null;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, design.elements]);

  const rules = useMemo(
    () => ({ safeMm: config.print.safeMm, keepouts: config.print.keepouts }),
    [config.print.keepouts, config.print.safeMm],
  );

  function commitPose(element: DesignElement, next: DesignElement) {
    onChangeElement(clampElementPose(element, next, design.trim, rules));
  }

  return (
    <div ref={wrapRef} className="grid min-w-0 place-items-center overflow-hidden lg:absolute lg:inset-4">
      <Stage
        width={widthPx}
        height={heightPx}
        onMouseDown={(event) => {
          if (event.target === event.target.getStage()) {
            onSelect(null);
          }
        }}
        onTouchStart={(event) => {
          if (event.target === event.target.getStage()) {
            onSelect(null);
          }
        }}
      >
        <Layer>
          <Rect x={0} y={0} width={widthPx} height={heightPx} fill="#d9dddc" />
          <Group scaleX={pxPerMm} scaleY={pxPerMm}>
            {layout?.background ? (
              <Path data={layout.background.pathMm} fill={layout.background.colour} />
            ) : (
              <Path data={layout?.bleedPathMm ?? ""} fill="#ffffff" />
            )}
            {layout?.items.map((item) => {
              if (item.kind === "image") {
                return (
                  <AssetNode
                    key={item.elementId}
                    item={item}
                    preview={assets[item.assetId]}
                    mono={config.print.colourMode === "mono"}
                  />
                );
              }
              if (item.kind === "stroke") {
                return (
                  <Path
                    key={item.elementId}
                    data={item.pathMm}
                    stroke={item.colour}
                    strokeWidth={item.strokeWidthMm ?? 0.3}
                  />
                );
              }
              return (
                <Path
                  key={item.elementId ?? item.pathMm}
                  data={item.pathMm}
                  fill={item.colour}
                />
              );
            })}
            <Path
              data={layout?.bleedPathMm ?? ""}
              stroke="#16191A"
              strokeWidth={0.2}
            />
            <Path
              data={layout?.trimPathMm ?? ""}
              stroke="#BF3608"
              strokeWidth={0.25}
            />
            <Rect
              x={safe.xMm + bleed}
              y={safe.yMm + bleed}
              width={safe.wMm}
              height={safe.hMm}
              stroke="#1F6B4A"
              strokeWidth={0.2}
              dash={[1.2, 1.2]}
            />
            {config.print.keepouts.map((keepout, index) => {
              const rect = keepoutRect(keepout, design.trim.w, design.trim.h);
              return (
                <Rect
                  key={`${keepout.anchor}-${index}`}
                  x={rect.xMm + bleed}
                  y={rect.yMm + bleed}
                  width={rect.wMm}
                  height={rect.hMm}
                  fill="rgba(179,38,30,0.18)"
                  stroke="#B3261E"
                  strokeWidth={0.2}
                />
              );
            })}
          </Group>
          {/* Dim everything outside the safe area so the print limit is obvious. */}
          <Rect
            x={0}
            y={0}
            width={widthPx}
            height={(bleed + safe.yMm) * pxPerMm}
            fill="rgba(22,25,26,0.18)"
            listening={false}
          />
          <Rect
            x={0}
            y={(bleed + safe.yMm + safe.hMm) * pxPerMm}
            width={widthPx}
            height={heightPx}
            fill="rgba(22,25,26,0.18)"
            listening={false}
          />
          <Rect
            x={0}
            y={(bleed + safe.yMm) * pxPerMm}
            width={(bleed + safe.xMm) * pxPerMm}
            height={safe.hMm * pxPerMm}
            fill="rgba(22,25,26,0.18)"
            listening={false}
          />
          <Rect
            x={(bleed + safe.xMm + safe.wMm) * pxPerMm}
            y={(bleed + safe.yMm) * pxPerMm}
            width={widthPx}
            height={safe.hMm * pxPerMm}
            fill="rgba(22,25,26,0.18)"
            listening={false}
          />
          {design.elements.map((element) => (
            <Rect
              key={element.id}
              ref={(node) => {
                nodeRefs.current[element.id] = node;
              }}
              width={element.w * pxPerMm}
              height={element.h * pxPerMm}
              offsetX={(element.w * pxPerMm) / 2}
              offsetY={(element.h * pxPerMm) / 2}
              x={(element.x + element.w / 2 + bleed) * pxPerMm}
              y={(element.y + element.h / 2 + bleed) * pxPerMm}
              rotation={element.rotation}
              stroke={selectedId === element.id ? "#BF3608" : "transparent"}
              strokeWidth={1}
              draggable={!element.locked}
              onClick={() => onSelect(element.id)}
              onTap={() => onSelect(element.id)}
              onDragEnd={(event) => {
                const node = event.target;
                const centreX = node.x() / pxPerMm - bleed;
                const centreY = node.y() / pxPerMm - bleed;
                let x = centreX - element.w / 2;
                let y = centreY - element.h / 2;
                const trimCentreX = design.trim.w / 2;
                const trimCentreY = design.trim.h / 2;
                if (Math.abs(x + element.w / 2 - trimCentreX) < 1.5) {
                  x = trimCentreX - element.w / 2;
                }
                if (Math.abs(y + element.h / 2 - trimCentreY) < 1.5) {
                  y = trimCentreY - element.h / 2;
                }
                commitPose(element, {
                  ...element,
                  x,
                  y,
                });
              }}
              onTransformEnd={(event) => {
                const node = event.target;
                const scaleX = node.scaleX();
                const scaleY = node.scaleY();
                node.scaleX(1);
                node.scaleY(1);
                const w = Math.max(4, (node.width() * scaleX) / pxPerMm);
                const h = Math.max(4, (node.height() * scaleY) / pxPerMm);
                const centreX = node.x() / pxPerMm - bleed;
                const centreY = node.y() / pxPerMm - bleed;
                commitPose(element, {
                  ...element,
                  w,
                  h,
                  rotation: node.rotation(),
                  x: centreX - w / 2,
                  y: centreY - h / 2,
                });
              }}
            />
          ))}
          <Transformer
            ref={transformerRef}
            rotateEnabled
            enabledAnchors={[
              "top-left",
              "top-right",
              "bottom-left",
              "bottom-right",
            ]}
            anchorSize={room.touch ? 22 : 10}
            padding={4}
            boundBoxFunc={(oldBox, newBox) =>
              newBox.width < 16 || newBox.height < 16 ? oldBox : newBox
            }
          />
        </Layer>
      </Stage>
    </div>
  );
}

function AssetNode({
  item,
  preview,
  mono,
}: {
  item: {
    xMm: number;
    yMm: number;
    wMm: number;
    hMm: number;
    rotation: number;
  };
  preview: AssetPreview | undefined;
  mono: boolean;
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!preview) {
      return;
    }
    const next = new window.Image();
    next.onload = () => setImage(next);
    next.src = preview.url;
  }, [preview]);
  if (!preview || !image) {
    return (
      <Rect
        x={item.xMm}
        y={item.yMm}
        width={item.wMm}
        height={item.hMm}
        fill="#1a1f26"
        stroke="#566063"
        strokeWidth={0.2}
      />
    );
  }
  return (
    <KonvaImage
      image={image}
      x={item.xMm + item.wMm / 2}
      y={item.yMm + item.hMm / 2}
      width={item.wMm}
      height={item.hMm}
      offsetX={item.wMm / 2}
      offsetY={item.hMm / 2}
      rotation={item.rotation}
      opacity={mono ? 0.95 : 1}
    />
  );
}
