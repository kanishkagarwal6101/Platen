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
  const sheetW = Math.max(widthMm, 1) + bleed * 2;
  const sheetH = Math.max(heightMm, 1) + bleed * 2;
  // Marks and labels scale with the sheet, so a 300 mm piece stays as readable as a 20 mm one.
  const unit = Math.max(sheetW, sheetH) * 0.05;
  const hair = unit * 0.07;
  const pad = unit * 3.2;
  const viewW = sheetW + pad * 2;
  const viewH = sheetH + pad * 2;
  const originX = pad;
  const originY = pad;
  const trimX = originX + bleed;
  const trimY = originY + bleed;
  const radius =
    shape === "rounded" ? Math.min(widthMm, heightMm) * 0.08 : 0;

  return (
    <figure className="well flex flex-col justify-center p-4">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="setup-sheet mx-auto h-auto max-h-96 w-full"
        role="img"
        aria-label={`Size preview, ${widthMm} by ${heightMm} millimetres`}
      >
        <rect
          x={originX}
          y={originY}
          width={sheetW}
          height={sheetH}
          fill="rgb(255 255 255 / 0.08)"
          stroke="rgb(255 255 255 / 0.3)"
          strokeWidth={hair}
        />
        {shape === "ellipse" ? (
          <ellipse
            cx={trimX + widthMm / 2}
            cy={trimY + heightMm / 2}
            rx={widthMm / 2}
            ry={heightMm / 2}
            fill="#ffffff"
            stroke="#8adcff"
            strokeWidth={hair}
          />
        ) : (
          <rect
            x={trimX}
            y={trimY}
            width={widthMm}
            height={heightMm}
            rx={radius}
            fill="#ffffff"
            stroke="#8adcff"
            strokeWidth={hair}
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
              stroke="#7a8499"
              strokeDasharray={`${unit * 0.4} ${unit * 0.3}`}
              strokeWidth={hair}
            />
          ) : (
            <rect
              x={trimX + safe}
              y={trimY + safe}
              width={widthMm - safe * 2}
              height={heightMm - safe * 2}
              fill="none"
              stroke="#7a8499"
              strokeDasharray={`${unit * 0.4} ${unit * 0.3}`}
              strokeWidth={hair}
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
              stroke="#d9780f"
              strokeWidth={hair * 1.4}
            />
          );
        })}
        <CropMarks x={trimX} y={trimY} w={widthMm} h={heightMm} unit={unit} />
        <DimensionH
          x={trimX}
          y={trimY + heightMm + bleed + unit * 1.2}
          w={widthMm}
          unit={unit}
          label={`${widthMm} mm`}
        />
        <DimensionV
          x={trimX - bleed - unit * 1.2}
          y={trimY}
          h={heightMm}
          unit={unit}
          label={`${heightMm} mm`}
        />
      </svg>
      <figcaption className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted">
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
  unit,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  unit: number;
}) {
  const m = unit * 0.8;
  const g = unit * 0.2;
  const stroke = { stroke: "#f6f7fb", strokeWidth: unit * 0.07 };
  return (
    <g>
      <line x1={x - m} y1={y} x2={x - g} y2={y} {...stroke} />
      <line x1={x} y1={y - m} x2={x} y2={y - g} {...stroke} />
      <line x1={x + w + g} y1={y} x2={x + w + m} y2={y} {...stroke} />
      <line x1={x + w} y1={y - m} x2={x + w} y2={y - g} {...stroke} />
      <line x1={x - m} y1={y + h} x2={x - g} y2={y + h} {...stroke} />
      <line x1={x} y1={y + h + g} x2={x} y2={y + h + m} {...stroke} />
      <line x1={x + w + g} y1={y + h} x2={x + w + m} y2={y + h} {...stroke} />
      <line x1={x + w} y1={y + h + g} x2={x + w} y2={y + h + m} {...stroke} />
    </g>
  );
}

function DimensionH({
  x,
  y,
  w,
  label,
  unit,
}: {
  x: number;
  y: number;
  w: number;
  label: string;
  unit: number;
}) {
  const stroke = { stroke: "#8adcff", strokeWidth: unit * 0.07 };
  const tick = unit * 0.35;
  return (
    <g>
      <line x1={x} y1={y} x2={x + w} y2={y} {...stroke} />
      <line x1={x} y1={y - tick} x2={x} y2={y + tick} {...stroke} />
      <line x1={x + w} y1={y - tick} x2={x + w} y2={y + tick} {...stroke} />
      <text x={x + w / 2} y={y + unit * 1.3} textAnchor="middle" fill="#f6f7fb" fontSize={unit}>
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
  unit,
}: {
  x: number;
  y: number;
  h: number;
  label: string;
  unit: number;
}) {
  const stroke = { stroke: "#8adcff", strokeWidth: unit * 0.07 };
  const tick = unit * 0.35;
  const textX = x - unit * 0.6;
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + h} {...stroke} />
      <line x1={x - tick} y1={y} x2={x + tick} y2={y} {...stroke} />
      <line x1={x - tick} y1={y + h} x2={x + tick} y2={y + h} {...stroke} />
      <text
        x={textX}
        y={y + h / 2}
        textAnchor="middle"
        fill="#f6f7fb"
        fontSize={unit}
        transform={`rotate(-90 ${textX} ${y + h / 2})`}
      >
        {label}
      </text>
    </g>
  );
}
