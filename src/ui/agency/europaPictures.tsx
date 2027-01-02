import type { ReactNode } from 'react';

/** The patches of chapter 5, 100 units wide. The edge covers the last 7. */

const PALE = '#f3f0e6';
const GOLD = '#ffb71b';
const RED = '#d8432f';

const stars = (...at: readonly (readonly [number, number, number])[]) =>
  at.map(([x, y, r]) => (
    <path
      key={`${String(x)} ${String(y)}`}
      transform={`translate(${String(x)} ${String(y)}) scale(${String(r)})`}
      d="M0-2.400L.7-.7 2.400 0 .7.7 0 2.400-.7.7-2.400 0-.7-.7z"
      fill="#fff"
    />
  ));

/** One wing of three panels, from the body outwards. */
const wing = (side: 1 | -1) => (
  <g transform={`scale(${String(side)} 1)`}>
    <path d="M8-1h6v2H8z" fill={PALE} />
    {[14, 24, 34].map((x) => (
      <path
        key={x}
        d={`M${String(x)}-6h9V6h-9z`}
        fill="#24508c"
        stroke={PALE}
        strokeWidth="1.200"
      />
    ))}
  </g>
);

/** The ship as it flies, its middle at the origin, 86 wide: the dish in front, the tank behind. */
export const ship = (at: string): ReactNode => (
  <g transform={at}>
    {wing(1)}
    {wing(-1)}
    <path d="M-7-8H7L9 9H-9z" fill={GOLD} />
    <path d="M0-8h7L9 9H0z" fill="#000" opacity=".14" />
    <path d="M-10 9h20c2 6 1 12-3 15H-7c-4-3-5-9-3-15z" fill={PALE} />
    <path d="M0 9h10c2 6 1 12-3 15H0z" fill="#000" opacity=".12" />
    <path d="M-4 24h8l3 5H-7z" fill="#5a6475" />
    <path d="M-15-17h30c-2 7-8 10-15 10s-13-3-15-10z" fill={PALE} />
    <path d="M-15-17h30l-1 2.400h-28z" fill="#9fb0c6" />
    <path d="M-.8-26h1.600v10H-.8z" fill={PALE} />
    <circle cy="-26" r="2.200" fill={RED} />
  </g>
);

const jupiter = (
  <>
    <circle cx="68" cy="52" r="46" fill="#e9bf8c" />
    <path
      d="M24 30c28 8 62 8 92 0v9c-30 8-66 8-96 0zM20 56c30 9 66 9 96 0v10c-30 8-62 8-90 0z"
      fill="#b1613b"
    />
    <path
      d="M22 44c30 7 64 7 94 0v4c-30 7-64 7-95 0zM34 80c24 6 50 6 74 0v6c-20 5-48 5-66 0z"
      fill="#d49a69"
    />
    <ellipse cx="76" cy="61" rx="11" ry="5.500" fill={RED} />
    <ellipse cx="76" cy="61" rx="6" ry="2.600" fill="#f0926d" />
  </>
);

export const EUROPA_PICTURES = {
  /** Both halves, and the own station where they meet. */
  'ship-built': {
    cloth: '#1d3f78',
    art: (
      <>
        {stars([24, 20, 1.5], [78, 22, 1.2], [84, 44, 1], [16, 46, 1.1])}
        <circle cx="50" cy="124" r="52" fill="#2f86c9" />
        <path d="M28 82c8-5 18-4 24-1s14 2 16 6-14 6-22 7-26-6-18-12z" fill="#4fae6a" />
        {ship('translate(50 47) scale(.94)')}
      </>
    ),
  },
  /** The own town from very high above, with all lights on, and the ship that goes by. */
  'past-home': {
    cloth: '#0d1838',
    art: (
      <>
        {stars([18, 20, 1.3], [50, 12, 1], [84, 32, 1.2])}
        <circle cx="50" cy="128" r="70" fill="#1b4c82" />
        <circle cx="50" cy="128" r="65" fill="#102c56" />
        <path d="M20 82c12-12 26-10 34-13s20 2 28 12c-14 9-46 12-62 1z" fill="#1c463c" />
        <circle cx="50" cy="78" r="13" fill="#ffd98a" opacity=".25" />
        <g fill="#ffe3a0">
          {[
            [43, 77, 2.2],
            [50, 74, 2.8],
            [57, 77, 2.2],
            [47, 82, 2],
            [55, 83, 1.8],
            [64, 80, 1.5],
            [37, 81, 1.5],
          ].map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} />
          ))}
        </g>
        <path
          d="M4 58C26 44 60 30 96 30"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.400"
          strokeDasharray="6 4"
        />
        {ship('translate(52 40) rotate(66) scale(.56)')}
      </>
    ),
  },
  /** Small, in front of something that fills the window. */
  'at-jupiter': {
    cloth: '#141d3f',
    art: (
      <>
        {stars([14, 30, 1.2], [20, 70, 1.3], [30, 14, 1])}
        {jupiter}
        <circle cx="27" cy="80" r="6.500" fill="#e8f3f9" />
        <path d="M22 78l10 4M25 75l4 11" stroke="#b0633d" strokeWidth="1" />
        {ship('translate(37 45) rotate(-18) scale(.62)')}
      </>
    ),
  },
  /** One dive, and everything that it sends home. */
  'strong-signs': {
    cloth: '#175a78',
    art: (
      <>
        {stars([18, 24, 1.2], [80, 18, 1.3])}
        <path d="M0 64c30-9 70-9 100 0v36H0z" fill="#e3f0f7" />
        <path d="M0 76c30-7 70-7 100 0v24H0z" fill="#b5d3e3" />
        <g fill="none" stroke="#b0633d" strokeWidth="2.200" strokeLinecap="round">
          <path d="M8 70c20 8 34-4 50 8s24 2 36 8M30 62c6 10 2 18 12 32M70 62c-8 10 2 16-6 30" />
        </g>
        <path
          d="M6 22c20 30 66 38 90 8"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.400"
          strokeDasharray="6 4"
        />
        <g fill="none" stroke="#8ff0c8" strokeWidth="2.400" strokeLinecap="round">
          <path d="M42 55q8 5 16 0M38 60q12 7 24 0" />
        </g>
        {ship('translate(50 38) scale(.56)')}
      </>
    ),
  },
} satisfies Readonly<Record<string, { cloth: string; art: ReactNode }>>;
