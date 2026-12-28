import type { ReactNode } from 'react';

/** Small drawn things: a cup, a chair, the stamps on the letters. */

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** A cup from above. */
export function Mug({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <ellipse cx="66" cy="72" rx="44" ry="42" fill="#000" opacity=".28" />
      <circle cx="58" cy="60" r="50" fill="none" stroke="#5b3216" strokeWidth="3" opacity=".25" />
      <path d="M92 44c20-8 26 14 6 22" stroke="#e9eef4" strokeWidth="9" {...line} />
      <circle cx="58" cy="58" r="42" fill="#e9eef4" />
      <circle cx="58" cy="58" r="35" fill="#b9c6d6" />
      <circle cx="59" cy="60" r="32" fill="#3a1f10" />
      <path d="M38 52c4-10 14-15 24-13" stroke="#8a5a38" strokeWidth="3.500" {...line} />
    </svg>
  );
}

/** A cup from the side. `full` is how much is left in it, 0 to 1. */
export function Cup({ full }: { full: number }) {
  return (
    <svg viewBox="0 0 90 90" className="cup" aria-hidden="true">
      <ellipse cx="42" cy="82" rx="40" ry="6" fill="#000" opacity=".25" />
      <path d="M66 30c22-4 22 30-2 32" stroke="#eef3f8" strokeWidth="8" {...line} />
      <path d="M12 18H70L64 74C63 82 19 82 18 74Z" fill="#eef3f8" />
      <path d="M50 18H70L64 74C63 79 52 80 46 80Z" fill="#cdd8e4" />
      <clipPath id="cup-glass">
        <path d="M20 26H62L57 70C56 74 26 74 25 70Z" />
      </clipPath>
      <g clipPath="url(#cup-glass)">
        <path d="M14 20H70V80H14Z" fill="#a9b7c8" />
        <path
          className="cup-coffee"
          d="M14 24H70V84H14Z"
          fill="#5a3018"
          style={{ transform: `translateY(${String((1 - full) * 50)}px)` }}
        />
      </g>
      {full > 0.4 && (
        <path
          className="cup-steam"
          d="M30 12c-4-5 4-7 0-12M44 12c-4-5 4-7 0-12"
          stroke="#eef3f8"
          strokeOpacity=".5"
          strokeWidth="3"
          {...line}
        />
      )}
    </svg>
  );
}

/** A folding chair, as they stand in the hall. */
export function Chair() {
  return (
    <svg viewBox="0 0 80 96" aria-hidden="true">
      <ellipse cx="40" cy="90" rx="34" ry="5" fill="#000" opacity=".3" />
      <path
        d="M22 60L14 88M58 60l8 28M26 60l8 26M54 60l-8 26"
        stroke="#7d8da2"
        strokeWidth="4"
        {...line}
      />
      <path d="M19 8L22 60M61 8l-3 52" stroke="#9fb0c5" strokeWidth="4.500" {...line} />
      <path d="M20 12h40l-1.500 20h-37Z" fill="#3a6ea5" />
      <path d="M20 12h40l-.4 5H20.400Z" fill="#5b91c9" />
      <path d="M16 56h48l4 9H12Z" fill="#3a6ea5" />
      <path d="M12 65h56v4H12Z" fill="#264d78" />
    </svg>
  );
}

/** What is printed on the stamps: something from the life of whoever wrote. */
const STAMPS: Readonly<Record<string, readonly [color: string, sign: ReactNode]>> = {
  ines: ['#2f7fc4', <path key="a" d="M8 24h24l-4 8H12ZM14 24v-8h12v8M20 16V8l6 5" />],
  bogdan: ['#b5423c', <path key="a" d="M11 9h18v20H11ZM11 20h18M15 33l-3 3M25 33l3 3M20 9V4" />],
  wanjiru: ['#c98d17', <path key="a" d="M20 6v28M6 20l14-6 14 6M14 32l6-3 6 3" />],
  emil: [
    '#1f8f86',
    <path
      key="a"
      d="M12 10c4-3 6 1 8 1s4-4 8-1c5 5 0 11-1 16-1 6-4 8-5 2l-2-6-2 6c-1 6-4 4-5-2-1-5-6-11-1-16Z"
    />,
  ],
  soledad: ['#8c4a2c', <path key="a" d="M4 32L16 12l6 9 4-6 10 17ZM12 19l4 3 3-3" />],
  kenji: [
    '#3f4a5c',
    <path key="a" d="M16 30V9l14-3v21M16 14l14-3M16 30a4 3 0 11-1-2M30 27a4 3 0 11-1-2" />,
  ],
  priya: [
    '#d8432f',
    <path key="a" d="M5 33l10-17h10l10 17ZM16 16c0-6 8-6 8 0M20 9V4M12 11L9 7M28 11l3-4" />,
  ],
  callum: [
    '#7a5cc0',
    <path
      key="a"
      d="M11 34a6 6 0 100-12 6 6 0 000 12ZM29 34a6 6 0 100-12 6 6 0 000 12ZM11 28l6-12h8l4 12M17 16l5 12M14 13h5"
    />,
  ],
  zofia: [
    '#24406b',
    <path key="a" d="M7 17h26v9c0 9-26 9-26 0ZM4 17h32M14 11c-2-3 2-4 0-7M22 11c-2-3 2-4 0-7" />,
  ],
  obinna: ['#c97a18', <path key="a" d="M7 32L31 8v24ZM24 32v-6h7" />],
  maren: [
    '#f07f2e',
    <path key="a" d="M10 34L24 16M22 11l7 7M27 9l5 5M31 5v3M35 12h-3M36 5l-3 3" />,
  ],
  tariq: ['#5a7a9c', <path key="a" d="M13 14h14l3-6H10ZM16 14v20M24 14v20M12 34h16M20 8V4" />],
  odile: [
    '#4d9fd0',
    <path key="a" d="M20 5v30M7 12.500l26 15M33 12.500l-26 15M16 7l4 4 4-4M16 33l4-4 4 4" />,
  ],
  davi: [
    '#37b36c',
    <path
      key="a"
      d="M20 34a14 14 0 100-28 14 14 0 000 28ZM20 14l6 4-2 7h-8l-2-7ZM20 14V6M26 18l7-2M24 25l4 7M16 25l-4 7M14 18l-7-2"
    />,
  ],
};
export function Stamp({ person }: { person: string }) {
  const [color, sign] = STAMPS[person] ?? ['#888', null];
  return (
    <svg viewBox="0 0 48 52" className="stamp" aria-hidden="true">
      <path
        d="M2 2h44v48H2Z"
        fill="#fffdf6"
        stroke="#fffdf6"
        strokeWidth="4"
        strokeDasharray="0.1 5.200"
        strokeLinecap="round"
      />
      <path d="M5 5h38v42H5Z" fill={color} />
      <g transform="translate(4 6)" stroke="#fff" strokeWidth="2.400" {...line}>
        {sign}
      </g>
    </svg>
  );
}
