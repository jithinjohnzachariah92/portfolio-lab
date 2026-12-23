/**
 * Minimal silhouette scenes for the journey backdrop. They are original vector drawings (simple
 * shapes, no traced artwork) and purely decorative, so every svg is aria-hidden.
 * Colour comes from CSS (`color` on the svg), so each scene is themed in Journey.module.css.
 */
import { useId } from 'react';

type SceneProps = { readonly className?: string };

/** Deterministic ruler so server and client render identical markup (no Math.random). */
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/* ------------------------------------------------------------------ Kochi */

const FRONDS = [
  'M0 0 Q-35 -30 -80 -8',
  'M0 0 Q-25 -48 -62 -42',
  'M0 0 Q-4 -56 -12 -72',
  'M0 0 Q25 -48 62 -42',
  'M0 0 Q35 -30 80 -8',
  'M0 0 Q-30 -8 -70 28',
  'M0 0 Q30 -8 70 28',
];

const Palm = ({
  x,
  y,
  scale = 1,
  lean = 1,
}: {
  x: number;
  y: number;
  scale?: number;
  lean?: number;
}) => (
  <g transform={`translate(${x} ${y}) scale(${scale * lean} ${scale})`}>
    <path
      d="M0 0 Q8 -70 22 -140"
      fill="none"
      stroke="currentColor"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <g transform="translate(22 -140)">
      {FRONDS.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      ))}
    </g>
  </g>
);

/** A Chinese fishing net: a cantilevered boom on a post, with the net hanging from its tip. */
const FishingNet = ({
  x,
  y,
  scale = 1,
  opacity = 1,
  meshId,
}: {
  x: number;
  y: number;
  scale?: number;
  opacity?: number;
  meshId: string;
}) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
    <rect x="-14" y="-8" width="130" height="8" fill="currentColor" />
    <line
      x1="90"
      y1="0"
      x2="90"
      y2="-98"
      stroke="currentColor"
      strokeWidth="7"
    />
    <line
      x1="0"
      y1="-30"
      x2="240"
      y2="-170"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <line
      x1="0"
      y1="-30"
      x2="12"
      y2="-4"
      stroke="currentColor"
      strokeWidth="3"
    />
    <line
      x1="240"
      y1="-170"
      x2="12"
      y2="-4"
      stroke="currentColor"
      strokeWidth="2"
    />
    <polygon
      points="165,-126 235,-167 258,-14 178,2"
      fill={`url(#${meshId})`}
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  </g>
);

export const IndiaScene = ({ className }: SceneProps) => {
  // Unique per instance (reduced to plain ASCII so it is safe inside url(#…) whatever id format React uses).
  const meshId = `scene${useId().replace(/[^A-Za-z0-9_-]/g, '')}-mesh`;
  return (
    <svg
      className={className}
      viewBox="0 0 1600 400"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id={meshId} width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M0 0L9 9M9 0L0 9" stroke="currentColor" strokeWidth="1.2" />
        </pattern>
      </defs>

      {/* Birds over the backwater. */}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.7"
      >
        <path d="M700 70 q12 -14 24 0 q12 -14 24 0" />
        <path d="M760 110 q9 -10 18 0 q9 -10 18 0" />
        <path d="M1010 60 q10 -12 20 0 q10 -12 20 0" />
      </g>

      <Palm x={40} y={345} scale={1.15} />
      <FishingNet x={200} y={345} scale={1.05} meshId={meshId} />
      <FishingNet x={570} y={345} scale={0.8} opacity={0.75} meshId={meshId} />
      <FishingNet x={850} y={345} scale={1.1} meshId={meshId} />
      <Palm x={1190} y={345} scale={1.2} lean={-1} />
      <Palm x={1500} y={345} scale={0.95} />

      {/* A small fishing boat. */}
      <g transform="translate(1300 352)">
        <path d="M0 0 L130 0 L108 20 L22 20 Z" fill="currentColor" />
        <rect x="62" y="-26" width="34" height="26" fill="currentColor" />
        <line
          x1="30"
          y1="0"
          x2="30"
          y2="-52"
          stroke="currentColor"
          strokeWidth="4"
        />
      </g>

      {/* Backwater. */}
      <rect
        x="0"
        y="345"
        width="1600"
        height="55"
        fill="currentColor"
        opacity="0.45"
      />
      <g
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.6"
      >
        {range(14).map((i) => (
          <line
            key={i}
            x1={60 + i * 115}
            y1={365 + (i % 3) * 9}
            x2={100 + i * 115}
            y2={365 + (i % 3) * 9}
          />
        ))}
      </g>
    </svg>
  );
};

/* ----------------------------------------------------------------- London */

const Windows = ({
  x,
  y,
  cols,
  rows,
  gap = 11,
}: {
  x: number;
  y: number;
  cols: number;
  rows: number;
  gap?: number;
}) => (
  <g fill="#ffe3a0">
    {range(cols * rows).map((i) => (
      // A few windows stay dark so the glow reads as lived-in, deterministically.
      <rect
        key={i}
        x={x + (i % cols) * gap}
        y={y + Math.floor(i / cols) * gap}
        width="4"
        height="5"
        opacity={(i * 7) % 5 === 0 ? 0 : 0.9}
      />
    ))}
  </g>
);

export const LondonScene = ({ className }: SceneProps) => (
  <svg
    className={className}
    viewBox="0 0 1600 400"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
    focusable="false"
  >
    {/* Distant buildings. */}
    <g fill="currentColor" opacity="0.55">
      <rect x="760" y="280" width="52" height="80" />
      <rect x="820" y="250" width="40" height="110" />
      <rect x="868" y="290" width="62" height="70" />
      <rect x="1250" y="270" width="44" height="90" />
      <rect x="1560" y="230" width="40" height="130" />
    </g>

    {/* Palace of Westminster and the Elizabeth Tower. */}
    <g fill="currentColor">
      <rect x="40" y="305" width="204" height="55" />
      {[60, 108, 156, 204].map((tx) => (
        <g key={tx}>
          <rect x={tx} y="272" width="16" height="34" />
          <polygon points={`${tx - 2},272 ${tx + 8},252 ${tx + 18},272`} />
        </g>
      ))}
      <rect x="242" y="150" width="36" height="210" />
      <rect x="236" y="105" width="48" height="52" />
      <rect x="242" y="78" width="36" height="28" />
      <polygon points="238,78 260,10 282,78" />
    </g>
    <circle fill="#ffe3a0" cx="260" cy="131" r="12" opacity="0.95" />
    <Windows x={46} y={308} cols={16} rows={2} gap={12} />

    {/* The London Eye. */}
    <g
      transform="translate(640 215)"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
    >
      <line x1="0" y1="0" x2="-44" y2="145" strokeWidth="8" />
      <line x1="0" y1="0" x2="44" y2="145" strokeWidth="8" />
      <circle r="120" strokeWidth="5" />
      <circle r="111" strokeWidth="2" />
      {range(16).map((i) => {
        const a = (i / 16) * Math.PI * 2;
        const cx = Math.cos(a);
        const sy = Math.sin(a);
        return (
          <g key={i}>
            <line
              x1="0"
              y1="0"
              x2={(cx * 120).toFixed(1)}
              y2={(sy * 120).toFixed(1)}
              strokeWidth="1.5"
            />
            <circle
              cx={(cx * 120).toFixed(1)}
              cy={(sy * 120).toFixed(1)}
              r="6"
              fill="currentColor"
              strokeWidth="0"
            />
          </g>
        );
      })}
    </g>

    {/* Tower Bridge. */}
    <g fill="currentColor">
      {[980, 1160].map((tx) => (
        <g key={tx}>
          <rect x={tx - 24} y="170" width="48" height="190" />
          <polygon points={`${tx - 31},170 ${tx},118 ${tx + 31},170`} />
          <rect x={tx - 32} y="150" width="8" height="26" />
          <rect x={tx + 24} y="150" width="8" height="26" />
        </g>
      ))}
      <rect x="1004" y="190" width="132" height="10" />
      <rect x="750" y="330" width="640" height="8" />
    </g>
    <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
      <path d="M956 188 Q860 300 750 332" />
      <path d="M1184 188 Q1280 300 1390 332" />
    </g>
    <Windows x={968} y={210} cols={3} rows={8} gap={14} />
    <Windows x={1148} y={210} cols={3} rows={8} gap={14} />

    {/* The Shard and the Gherkin. */}
    <g fill="currentColor">
      <polygon points="1316,360 1352,8 1388,360" />
      <ellipse cx="1470" cy="252" rx="28" ry="86" />
      <rect x="1458" y="320" width="24" height="40" />
    </g>
    <g stroke="#ffe3a0" strokeWidth="1.5" opacity="0.5">
      <line x1="1352" y1="8" x2="1346" y2="360" />
      <line x1="1352" y1="8" x2="1360" y2="360" />
    </g>

    {/* The Thames and its reflections. */}
    <rect
      x="0"
      y="360"
      width="1600"
      height="40"
      fill="currentColor"
      opacity="0.6"
    />
    <g fill="#ffe3a0" opacity="0.35">
      {range(18).map((i) => (
        <rect
          key={i}
          x={30 + i * 90}
          y={372 + (i % 3) * 8}
          width={22 + (i % 4) * 8}
          height="2.5"
        />
      ))}
    </g>
  </svg>
);

/** A handful of stars for the London sky; fixed positions so SSR and client match. */
export const Stars = ({ className }: SceneProps) => (
  <svg
    className={className}
    viewBox="0 0 100 60"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
  >
    {range(34).map((i) => (
      <circle
        key={i}
        cx={((i * 37.7) % 100).toFixed(1)}
        cy={((i * 23.3) % 46).toFixed(1)}
        r={i % 5 === 0 ? 0.28 : 0.16}
        opacity={0.35 + (i % 4) * 0.15}
      />
    ))}
  </svg>
);
