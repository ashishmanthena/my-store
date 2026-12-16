import { useId } from "react";
import type { Product } from "../lib/products.ts";

// Packaging drawn in SVG, so the shelf has real-looking products without photos.
// Each brand gets its own packaging colours, the way a real shelf looks.
// The brand name picks one of these, so a new brand gets a colour automatically.
const TONES = [
  { body: "#dde6dc", cap: "#4d6a58" }, // sage
  { body: "#f0deb2", cap: "#a8741f" }, // turmeric
  { body: "#e5cdb7", cap: "#87573a" }, // clay
  { body: "#e8c4c9", cap: "#8a3649" }, // rose
  { body: "#d9e1e6", cap: "#3f5f73" }, // slate blue
  { body: "#ece3d3", cap: "#6f665a" }, // oat
];
function toneFor(brand: string) {
  let hash = 0;
  for (const ch of brand) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

type Form = NonNullable<Product["form"]>;

// Each form: the body outline, the cap parts, and where the paper label sits.
type Shape = { body: string; caps: string[]; label: [number, number, number, number] };
const SHAPES: Record<Form, Shape> = {
  dropper: {
    body: "M40 82 Q40 70 52 68 H68 Q80 70 80 82 V142 Q80 148 74 148 H46 Q40 148 40 142 Z",
    caps: ["M50 52 H70 V70 H50 Z", "M53 22 Q60 14 67 22 V54 H53 Z"],
    label: [44, 94, 32, 38],
  },
  tube: {
    body: "M36 34 H84 L76 124 H44 Z",
    caps: ["M34 26 H86 V38 H34 Z", "M45 122 H75 V148 H45 Z"],
    label: [44, 56, 32, 44],
  },
  jar: {
    body: "M30 104 H90 V140 Q90 148 82 148 H38 Q30 148 30 140 Z",
    caps: ["M27 84 H93 V106 H27 Z"],
    label: [34, 114, 52, 22],
  },
  pump: {
    body: "M38 74 Q38 66 46 66 H74 Q82 66 82 74 V142 Q82 148 76 148 H44 Q38 148 38 142 Z",
    caps: ["M48 52 H72 V68 H48 Z", "M56 34 H64 V54 H56 Z", "M46 26 H80 Q86 26 86 32 H78 V36 H46 Z"],
    label: [44, 90, 32, 40],
  },
  bottle: {
    body: "M40 72 Q40 60 52 58 H68 Q80 60 80 72 V142 Q80 148 74 148 H46 Q40 148 40 142 Z",
    caps: ["M50 46 H70 V60 H50 Z", "M47 24 H73 V48 H47 Z"],
    label: [44, 86, 32, 46],
  },
  stick: {
    body: "M48 86 H72 V146 Q72 148 70 148 H50 Q48 148 48 146 Z",
    caps: ["M48 46 Q48 42 52 42 H68 Q72 42 72 46 V88 H48 Z"],
    label: [51, 104, 18, 30],
  },
};

type Props = { product: Product; size?: "card" | "large" };

export function Pack({ product, size = "card" }: Props) {
  const id = useId();
  const tone = toneFor(product.brand);
  const shape = SHAPES[product.form ?? "bottle"];
  const [lx, ly, lw, lh] = shape.label;

  return (
    <svg
      className={size === "large" ? "pack large" : "pack"}
      viewBox="0 0 120 160"
      preserveAspectRatio="xMidYMax meet"
      role="img"
      aria-label={`${product.name}, ${product.form ?? "bottle"}`}
    >
      <defs>
        {/* Light from the left: a soft highlight, then a gentle shadow on the right. */}
        <linearGradient id={`${id}-shade`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#1f1b16" stopOpacity="0.14" />
        </linearGradient>
        <radialGradient id={`${id}-floor`}>
          <stop offset="0" stopColor="#1f1b16" stopOpacity="0.22" />
          <stop offset="1" stopColor="#1f1b16" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="60" cy="149" rx="40" ry="5" fill={`url(#${id}-floor)`} />

      <path d={shape.body} fill={tone.body} />
      <path d={shape.body} fill={`url(#${id}-shade)`} />

      {shape.caps.map((d) => (
        <g key={d}>
          <path d={d} fill={tone.cap} />
          <path d={d} fill={`url(#${id}-shade)`} opacity="0.7" />
        </g>
      ))}

      {/* The paper label: a few printed lines in the cap colour. */}
      <rect x={lx} y={ly} width={lw} height={lh} rx="2" fill="#fbf8f2" opacity="0.92" />
      <rect x={lx + 4} y={ly + 5} width={lw * 0.55} height="2.5" rx="1" fill={tone.cap} />
      <rect x={lx + 4} y={ly + 11} width={lw - 8} height="1.5" rx="0.75" fill={tone.cap} opacity="0.45" />
      {lh > 24 && <rect x={lx + 4} y={ly + 16} width={lw * 0.6} height="1.5" rx="0.75" fill={tone.cap} opacity="0.45" />}
    </svg>
  );
}
