import type { CSSProperties } from "react";

type Finish = {
  /** Light behind the piece. */
  /** Material the artwork is printed or engraved on. */
  sheet: CSSProperties;
  widthClass: string;
  holes?: "corners" | "top";
};

const WHITE_STOCK = "linear-gradient(150deg, #ffffff, #e6eaf2)";

const FINISHES: Record<string, Finish> = {
  "labels-stickers": {
    sheet: { background: WHITE_STOCK, borderRadius: "50%" },
    widthClass: "w-[46%]",
  },
  "race-event-numbers": {
    sheet: { background: WHITE_STOCK, borderRadius: 8 },
    widthClass: "w-[68%]",
    holes: "corners",
  },
  "mtb-boards": {
    sheet: { background: WHITE_STOCK, borderRadius: 20 },
    widthClass: "w-[52%]",
    holes: "top",
  },
  stamps: {
    sheet: { background: "linear-gradient(150deg, #f08b72, #c9553f)", borderRadius: 6 },
    widthClass: "w-[62%]",
  },
  trophies: {
    sheet: {
      background:
        "linear-gradient(115deg, #b9852c, #f7dd8d 28%, #d3a03f 48%, #fbe9ad 68%, #b27f28)",
      borderRadius: 6,
    },
    widthClass: "w-[70%]",
  },
  "laser-cut-work": {
    sheet: {
      background:
        "repeating-linear-gradient(94deg, rgb(120 72 28 / 0.16) 0 2px, transparent 2px 9px), linear-gradient(160deg, #ecc995, #cf9d60)",
      borderRadius: 14,
    },
    widthClass: "w-[66%]",
  },
};

const FALLBACK: Finish = {
  sheet: { background: WHITE_STOCK, borderRadius: 8 },
  widthClass: "w-[60%]",
};

const HOLE_POSITIONS = {
  corners: ["left-[4%] top-[6%]", "right-[4%] top-[6%]", "bottom-[6%] left-[4%]", "bottom-[6%] right-[4%]"],
  top: ["left-[12%] top-[8%]", "right-[12%] top-[8%]"],
} as const;

/** Neutral light behind every piece, so the printed work supplies the colour. */
export const PRODUCT_GLOW =
  "radial-gradient(circle at 50% 38%, #6a6f7a, #30333a 52%, #15171b 88%)";

/**
 * Shows an engine sample on the material it is made from. The PNG is multiplied
 * over the stock, so the artwork itself is still exactly what the engine drew.
 */
export function ProductArt({
  slug,
  src,
  alt,
  className,
}: {
  slug: string;
  src: string;
  alt: string;
  className?: string;
}) {
  const finish = FINISHES[slug] ?? FALLBACK;
  return (
    <div
      className={`art relative isolate overflow-hidden shadow-[0_28px_48px_-16px_rgb(0_0_0/0.7)] ${className ?? finish.widthClass}`}
      style={finish.sheet}
    >
      {/* Small static engine PNG; next/image would add a request hop for no gain. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="block h-auto w-full mix-blend-multiply" />
      {finish.holes
        ? HOLE_POSITIONS[finish.holes].map((position) => (
            <span
              key={position}
              aria-hidden
              className={`absolute aspect-square w-[4.5%] rounded-full bg-[#17191d] shadow-[inset_0_2px_3px_rgb(0_0_0/0.8)] ${position}`}
            />
          ))
        : null}
    </div>
  );
}
