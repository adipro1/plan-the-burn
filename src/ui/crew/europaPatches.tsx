import type { Look } from '../agency/Patch.tsx';
import { ship } from '../agency/europaPictures.tsx';

const CREAM = '#f3f0e6';
const GOLD = '#ffb71b';
const star = (x: number, y: number, r: number) => (
  <path
    key={`${String(x)} ${String(y)}`}
    transform={`translate(${String(x)} ${String(y)}) scale(${String(r)})`}
    d="M0-2.400L.7-.7 2.400 0 .7.7 0 2.400-.7.7-2.400 0-.7-.7z"
    fill="#fff"
  />
);

/** Patches of the two halves of the ship, and of the last dive. */
export const EUROPA_LOOKS = {
  /** Round, full and not very clever. */
  'europa-tank': {
    cloth: '#2b4f8c',
    edge: CREAM,
    shape: 'round',
    picture: (
      <>
        {[star(24, 28, 1.4), star(78, 30, 1.2), star(20, 58, 1)]}
        <circle cx="50" cy="128" r="48" fill="#2f86c9" />
        <path d="M30 88c8-5 16-4 22-1s12 3 14 6-14 6-20 6-24-5-16-11z" fill="#4fae6a" />
        <path d="M32 30c0-8 8-14 18-14s18 6 18 14v24c0 8-8 14-18 14s-18-6-18-14z" fill={CREAM} />
        <path d="M50 16c10 0 18 6 18 14v24c0 8-8 14-18 14z" fill="#c9cfd8" />
        <path d="M32 34h36v6H32zM32 46h36v6H32z" fill={GOLD} />
        <path d="M44 68h12l4 8H40z" fill="#5a6475" />
        <path d="M22 36h9v12h-9zM69 36h9v12h-9z" fill="#3f7fd0" />
      </>
    ),
  },
  /** With a dish, a radar and a strong box for its head. */
  'europa-ship': {
    cloth: '#7c2f3e',
    edge: GOLD,
    shape: 'shield',
    picture: (
      <>
        {[star(22, 26, 1.3), star(80, 28, 1.5), star(76, 74, 1.1), star(24, 72, 1.3)]}
        {ship('translate(50 52) scale(.92)')}
      </>
    ),
  },
  /** For the end of the story: the ship, the ice, and what is under it. */
  ocean: {
    cloth: '#0d1838',
    edge: GOLD,
    shape: 'round',
    picture: (
      <>
        {[star(26, 24, 1.3), star(76, 22, 1.1)]}
        <path d="M0 48l16-3 18 4 20-5 20 4 26-3v18H0z" fill="#e3f0f7" />
        <path d="M0 60l18 2 16-3 20 4 18-3 28 3v8H0z" fill="#a9cbdf" />
        <path d="M30 47l6 9-4 12M70 47l-4 9 5 11" stroke="#b0633d" strokeWidth="2" fill="none" />
        <path d="M0 68c30 5 70 5 100 0v32H0z" fill="#12568c" />
        <path d="M50 30L30 90h40z" fill="#ffe27a" opacity=".38" />
        <g fill="none" stroke="#8fd3ff" strokeWidth="2.600" strokeLinecap="round">
          <path d="M14 78q6-5 12 0t12 0M50 84q6-5 12 0t12 0M30 91q6-5 12 0t12 0" />
        </g>
        {ship('translate(50 30) scale(.56)')}
      </>
    ),
  },
} satisfies Readonly<Record<string, Look>>;
