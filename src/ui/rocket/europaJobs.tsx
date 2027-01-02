import type { ReactNode } from 'react';
import { ship } from '../agency/europaPictures.tsx';

const PALE = '#f3f0e6';
const GOLD = '#ffb71b';

const sky = [
  [22, 16, 0.9],
  [54, 40, 1.3],
  [84, 14, 1],
  [118, 30, 0.9],
  [196, 16, 1.2],
  [226, 42, 0.9],
  [252, 14, 1.1],
  [286, 30, 1],
].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" />);

/** The station from far away, where both halves wait for each other. */
const station = (at: string) => (
  <g transform={at}>
    <path d="M-16-2h32v4h-32z" fill={PALE} />
    <path d="M-16-9h6v18h-6zM10-9h6v18h-6z" fill="#3f7fd0" stroke={PALE} strokeWidth=".8" />
    <path d="M-5-4H5v8H-5z" fill={PALE} />
    <circle r="1.600" fill={GOLD} />
  </g>
);
const earth = (
  <>
    <circle cx="150" cy="342" r="266" fill="#bfe6ff" opacity=".3" />
    <circle cx="150" cy="342" r="260" fill="#2f86c9" />
    <path
      d="M58 98c16-10 34-8 50-9s20 3 20 8-20 6-34 6-32 0-36-5zM176 88c16-3 34 0 44 6s-4 8-20 8-34-10-24-14z"
      fill="#4fae6a"
    />
  </>
);

/** What the two rockets for the ship to Europa carry, in the style of the other jobs. */
export const EUROPA_JOB_LOOKS: Readonly<Record<string, { sky: string; art: ReactNode }>> = {
  'europa-tank': {
    sky: '#14264d',
    art: (
      <>
        {sky}
        {earth}
        {station('translate(228 34)')}
        <g transform="translate(150 46) rotate(-9)">
          <path
            d="M-44-13c0-7 6-11 14-11h54c9 0 15 10 15 24s-6 24-15 24h-54c-8 0-14-4-14-11z"
            fill={PALE}
          />
          <path d="M-44 4h83c-1 12-7 20-15 20h-54c-8 0-14-4-14-11z" fill="#000" opacity=".13" />
          <path d="M-20-24h7v48h-7zM8-24h7v48H8z" fill={GOLD} />
          <path d="M-44-8l-14-6v28l14-6z" fill="#5a6475" />
          <path d="M39-7h8V7h-8z" fill="#8fa0b8" />
        </g>
      </>
    ),
  },
  'europa-ship': {
    sky: '#1a1b3c',
    art: (
      <>
        {sky}
        <circle cx="262" cy="78" r="46" fill="#e9bf8c" />
        <path
          d="M218 62c28 7 60 7 90 0v9c-30 7-62 7-92 0zM216 86c30 8 64 8 94 0v9c-30 7-60 7-88 0z"
          fill="#b1613b"
        />
        <circle cx="206" cy="30" r="8" fill="#e8f3f9" />
        <path d="M200 27l12 5M203 24l5 13" stroke="#b0633d" strokeWidth="1.100" />
        {ship('translate(150 50) rotate(-9) scale(1.050)')}
      </>
    ),
  },
};
