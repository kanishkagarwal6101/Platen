import type { ProductConfig, Shape } from "@/core/catalogue/product-config";

type Keepout = ProductConfig["print"]["keepouts"][number];

function keepoutBox(
  keepout: Keepout,
  widthMm: number,
  heightMm: number,
): { x: number; y: number; w: number; h: number } {
  const right = keepout.anchor === "tr" || keepout.anchor === "br";
  const bottom = keepout.anchor === "bl" || keepout.anchor === "br";
  return {
    x: right ? widthMm - keepout.dx - keepout.w : keepout.dx,
    y: bottom ? heightMm - keepout.dy - keepout.h : keepout.dy,
    w: keepout.w,
    h: keepout.h,
  };
}

export function SetupPreview({
  widthMm,
  heightMm,
  shape,
  config,
}: {
  widthMm: number;
  heightMm: number;
  shape: Shape;
  config: ProductConfig;
}) {
  const bleed = config.print.bleedMm;
  const safe = config.print.safeMm;
  const pad = 28;
  const sheetW = Math.max(widthMm, 1) + bleed * 2;
  const sheetH = Math.max(heightMm, 1) + bleed * 2;
  const viewW = sheetW + pad * 2;
  const viewH = sheetH + pad * 2 + 8;
  const originX = pad;
  const originY = pad;
  const trimX = originX + bleed;
  const trimY = originY + bleed;
  const radius =
    shape === "rounded" ? Math.min(widthMm, heightMm) * 0.08 : 0;

  return (
    <figure className="border border-ink/15 bg-surface p-3">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="setup-sheet h-auto w-full"
        role="img"
        aria-label={`Setup sheet, ${widthMm} by ${heightMm} millimetres`}
      >
        <rect
          x={originX}
          y={originY}
          width={sheetW}
          height={sheetH}
          fill="#eef0ef"
          stroke="#16191a"
          strokeWidth="0.4"
        />
        {shape === "ellipse" ? (
          <ellipse
            cx={trimX + widthMm / 2}
            cy={trimY + heightMm / 2}
            rx={widthMm / 2}
            ry={heightMm / 2}
            fill="#ffffff"
            stroke="#16191a"
            strokeWidth="0.5"
          />
        ) : (
          <rect
            x={trimX}
            y={trimY}
            width={widthMm}
            height={heightMm}
            rx={radius}
            fill="#ffffff"
            stroke="#16191a"
            strokeWidth="0.5"
          />
        )}
        {safe > 0 && widthMm > safe * 2 && heightMm > safe * 2 ? (
          shape === "ellipse" ? (
            <ellipse
              cx={trimX + widthMm / 2}
              cy={trimY + heightMm / 2}
              rx={widthMm / 2 - safe}
              ry={heightMm / 2 - safe}
              fill="none"
              stroke="#566063"
              strokeDasharray="2 1.5"
              strokeWidth="0.35"
            />
          ) : (
            <rect
              x={trimX + safe}
              y={trimY + safe}
              width={widthMm - safe * 2}
              height={heightMm - safe * 2}
              fill="none"
              stroke="#566063"
              strokeDasharray="2 1.5"
              strokeWidth="0.35"
            />
          )
        ) : null}
        {config.print.keepouts.map((keepout, index) => {
          const box = keepoutBox(keepout, widthMm, heightMm);
          return (
            <rect
              key={`${keepout.anchor}-${index}`}
              x={trimX + box.x}
              y={trimY + box.y}
              width={box.w}
              height={box.h}
              fill="none"
              stroke="#8a5a00"
              strokeWidth="0.4"
            />
          );
        })}
        <CropMarks x={trimX} y={trimY} w={widthMm} h={heightMm} />
        <DimensionH
          x={trimX}
          y={trimY + heightMm + bleed + 10}
          w={widthMm}
          label={`${widthMm} mm`}
        />
        <DimensionV
          x={trimX - bleed - 10}
          y={trimY}
          h={heightMm}
          label={`${heightMm} mm`}
        />
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>Trim {widthMm} × {heightMm} mm</span>
        <span>Bleed {bleed} mm</span>
        <span>Safe {safe} mm</span>
        <span>{config.print.dpi} dpi</span>
        <span>{config.print.colourMode.toUpperCase()}</span>
      </figcaption>
    </figure>
  );
}

function CropMarks({
  x,
  y,
  w,
  h,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  const m = 4;
  const stroke = { stroke: "#16191a", strokeWidth: 0.4 };
  return (
    <g>
      <line x1={x - m} y1={y} x2={x - 1} y2={y} {...stroke} />
      <line x1={x} y1={y - m} x2={x} y2={y - 1} {...stroke} />
      <line x1={x + w + 1} y1={y} x2={x + w + m} y2={y} {...stroke} />
      <line x1={x + w} y1={y - m} x2={x + w} y2={y - 1} {...stroke} />
      <line x1={x - m} y1={y + h} x2={x - 1} y2={y + h} {...stroke} />
      <line x1={x} y1={y + h + 1} x2={x} y2={y + h + m} {...stroke} />
      <line x1={x + w + 1} y1={y + h} x2={x + w + m} y2={y + h} {...stroke} />
      <line x1={x + w} y1={y + h + 1} x2={x + w} y2={y + h + m} {...stroke} />
    </g>
  );
}

function DimensionH({
  x,
  y,
  w,
  label,
}: {
  x: number;
  y: number;
  w: number;
  label: string;
}) {
  return (
    <g className="transition-[d] duration-200 ease-out">
      <line x1={x} y1={y} x2={x + w} y2={y} stroke="#566063" strokeWidth="0.35" />
      <line x1={x} y1={y - 2} x2={x} y2={y + 2} stroke="#566063" strokeWidth="0.35" />
      <line
        x1={x + w}
        y1={y - 2}
        x2={x + w}
        y2={y + 2}
        stroke="#566063"
        strokeWidth="0.35"
      />
      <text
        x={x + w / 2}
        y={y + 6}
        textAnchor="middle"
        fill="#566063"
        fontSize="5"
      >
        {label}
      </text>
    </g>
  );
}

function DimensionV({
  x,
  y,
  h,
  label,
}: {
  x: number;
  y: number;
  h: number;
  label: string;
}) {
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + h} stroke="#566063" strokeWidth="0.35" />
      <line x1={x - 2} y1={y} x2={x + 2} y2={y} stroke="#566063" strokeWidth="0.35" />
      <line
        x1={x - 2}
        y1={y + h}
        x2={x + 2}
        y2={y + h}
        stroke="#566063"
        strokeWidth="0.35"
      />
      <text
        x={x - 3}
        y={y + h / 2}
        textAnchor="middle"
        fill="#566063"
        fontSize="5"
        transform={`rotate(-90 ${x - 3} ${y + h / 2})`}
      >
        {label}
      </text>
    </g>
  );
}
