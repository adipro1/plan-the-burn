import type { ReactNode } from 'react';
import { BET_LOOKS } from '../crew/betPatches.tsx';
import { CREW_LOOKS } from '../crew/crewPatches.tsx';
import { EUROPA_LOOKS } from '../crew/europaPatches.tsx';
import { MARS_LOOKS } from '../crew/marsPatches.tsx';
import { JOB_LOOKS, NEW_BET_LOOKS } from '../crew/jobPatches.tsx';

/** What a patch shows: its cloth, its edge, and the picture sewn on it, 100 units wide. */
export interface Look {
  readonly cloth: string;
  readonly edge: string;
  readonly shape: 'round' | 'shield' | 'triangle' | 'square';
  readonly picture: ReactNode;
}

const SHAPES = {
  round: 'M50 4a46 46 0 110 92 46 46 0 010-92z',
  shield: 'M8 12c14 0 28-2 42-8 14 6 28 8 42 8 2 42-10 70-42 84C18 82 6 54 8 12z',
  triangle: 'M50 4c5 0 8 2 11 7l34 65c5 10 0 19-11 19H16C5 95 0 86 5 76l34-65c3-5 6-7 11-7z',
  square: 'M20 5h60c10 0 15 5 15 15v60c0 10-5 15-15 15H20C10 95 5 90 5 80V20C5 10 10 5 20 5z',
} as const;

const star = (x: number, y: number, r = 2.2) => (
  <path
    key={`${String(x)} ${String(y)}`}
    d={`M${String(x)} ${String(y - r * 2)}l${String(r * 0.6)} ${String(r * 1.4)} ${String(r * 1.4)} ${String(r * 0.6)}-${String(r * 1.4)} ${String(r * 0.6)}-${String(r * 0.6)} ${String(r * 1.4)}-${String(r * 0.6)}-${String(r * 1.4)}-${String(r * 1.4)}-${String(r * 0.6)} ${String(r * 1.4)}-${String(r * 0.6)}z`}
    fill="#fff"
  />
);
const earth = (y: number, land = '#4fae6a', sea = '#2f86c9') => (
  <>
    <circle cx="50" cy={y + 60} r="60" fill={sea} />
    <path
      d={`M22 ${String(y + 13)}c8-5 16-3 20 2s13 1 15 7-10 7-15 12-18 6-24 0-6-15 4-21zM64 ${String(y + 6)}c8 0 15 5 19 11s-2 11-8 9-8-6-12-9-5-11 1-11z`}
      fill={land}
    />
  </>
);
/** A small satellite, its middle at the origin. */
const craft = (at: string, body = '#f3f0e6') => (
  <g transform={at}>
    <path d="M-20-5h13V5h-13zM7-5h13V5H7z" fill="#24508c" stroke="#f3f0e6" strokeWidth="1.500" />
    <path d="M-7-8H7V8H-7z" fill={body} />
    <path d="M-1-15h2v7h-2z" fill="#f3f0e6" />
    <circle cy="-15" r="2.500" fill="#ffb71b" />
  </g>
);

const LOOKS = {
  /** A satellite that calls. */
  message: {
    cloth: '#d8432f',
    edge: '#ffe3b0',
    shape: 'round',
    picture: (
      <>
        {earth(66, '#ffe3b0', '#8d2417')}
        <g fill="none" stroke="#ffe3b0" strokeWidth="4" strokeLinecap="round">
          <path d="M38 32a17 17 0 0124 0M31 25a27 27 0 0138 0" />
        </g>
        {craft('translate(50 50) scale(1.1)')}
      </>
    ),
  },
  /** Something that a client wants to try out in space. */
  experiment: {
    cloth: '#6a3fa0',
    edge: '#8ff0c8',
    shape: 'triangle',
    picture: (
      <>
        {[star(30, 66), star(72, 58, 2.6), star(50, 24)]}
        <path d="M43 34h14v4h-3v14l14 25c2 4 0 7-4 7H36c-4 0-6-3-4-7l14-25V38h-3z" fill="#f3f0e6" />
        <path d="M42 62h16l8 15c1 2 0 4-2 4H36c-2 0-3-2-2-4z" fill="#43d692" />
        <circle cx="47" cy="70" r="3" fill="#fff" />
        <circle cx="55" cy="75" r="2" fill="#fff" />
      </>
    ),
  },
  /** A heavy box. */
  load: {
    cloth: '#e58a1f',
    edge: '#3a2410',
    shape: 'square',
    picture: (
      <>
        <path d="M50 24v10M36 46l14-13 14 13" stroke="#3a2410" strokeWidth="4" fill="none" />
        <circle cx="50" cy="20" r="6" fill="none" stroke="#3a2410" strokeWidth="4" />
        <path d="M24 46h52v36H24z" fill="#8a5426" />
        <path d="M24 46h52v8H24zM24 74h52v8H24zM46 46h8v36h-8z" fill="#c98a4a" />
      </>
    ),
  },
  /** A picture of the Earth from above. */
  photo: {
    cloth: '#12305a',
    edge: '#5cc0ff',
    shape: 'round',
    picture: (
      <>
        {earth(58)}
        <path d="M50 38L26 82h48z" fill="#ffe27a" opacity="0.55" />
        {craft('translate(50 32) scale(1.150)', '#ffb71b')}
        {[star(24, 30), star(78, 34, 2.6)]}
      </>
    ),
  },
  /** Listening to ships and tags. */
  signal: {
    cloth: '#0f8f8a',
    edge: '#f3f0e6',
    shape: 'shield',
    picture: (
      <>
        <path
          d="M16 62c8-5 14-5 22 0s14 5 22 0 16-5 25 0c-5 15-16 25-35 32-18-7-29-17-34-32z"
          fill="#0a5f77"
        />
        <path d="M28 52h44l-7 14H35z" fill="#f3f0e6" />
        <path d="M42 40h14v12H42z" fill="#d8432f" />
        <path d="M48 28h3v12h-3z" fill="#f3f0e6" />
        <path
          d="M40 27a11 11 0 0119 0M34 21a20 20 0 0131 0"
          fill="none"
          stroke="#ffe27a"
          strokeWidth="3.500"
          strokeLinecap="round"
        />
      </>
    ),
  },
  weather: {
    cloth: '#3f9be0',
    edge: '#ffffff',
    shape: 'round',
    picture: (
      <>
        <circle cx="66" cy="34" r="15" fill="#ffd23f" />
        <path d="M25 62a13 13 0 014-25 18 18 0 0134 2 12 12 0 014 23z" fill="#fff" />
        <path
          d="M32 70l-5 10M46 70l-5 10M60 70l-5 10"
          stroke="#12305a"
          strokeWidth="4.500"
          strokeLinecap="round"
        />
      </>
    ),
  },
  junk: {
    cloth: '#2b3140',
    edge: '#ff8a3d',
    shape: 'shield',
    picture: (
      <>
        {[star(26, 32), star(74, 26), star(66, 78, 1.8)]}
        <path d="M40 60l12-6 10 7-3 13-13 4-9-8z" fill="#9aa5b5" />
        <path d="M46 64l5 4 6-4" stroke="#5a6475" strokeWidth="3" fill="none" />
        <path
          d="M50 14v16M50 30c-16 2-22 14-18 28l6-3c-2-9 3-16 12-17 9 1 14 8 12 17l6 3c4-14-2-26-18-28z"
          fill="#ff8a3d"
          stroke="#ff8a3d"
          strokeWidth="3"
        />
      </>
    ),
  },
  /** The goal of the first chapter. */
  atlas: {
    cloth: '#0b1a33',
    edge: '#ffb71b',
    shape: 'round',
    picture: (
      <>
        <ellipse
          cx="50"
          cy="50"
          rx="41"
          ry="15"
          fill="none"
          stroke="#ffb71b"
          strokeWidth="2.500"
          transform="rotate(-24 50 50)"
        />
        <circle cx="50" cy="50" r="23" fill="#2f86c9" />
        <path
          d="M34 40c5-6 13-5 16-1s8 1 9 6-6 5-10 9-11 4-14 0-6-9-1-14zM56 58c5-2 11-1 12 2s-6 9-10 8-6-8-2-10z"
          fill="#4fae6a"
        />
        {craft('translate(50 16) scale(.62)', '#ffb71b')}
        {craft('translate(18 72) scale(.62)', '#ffb71b')}
        {craft('translate(82 72) scale(.62)', '#ffb71b')}
      </>
    ),
  },
  rescue: {
    cloth: '#f3f0e6',
    edge: '#d8432f',
    shape: 'round',
    picture: (
      <>
        <circle cx="50" cy="50" r="25" fill="none" stroke="#d8432f" strokeWidth="15" />
        <path d="M50 17v16M50 67v16M17 50h16M67 50h16" stroke="#fff" strokeWidth="11" />
      </>
    ),
  },
  ...BET_LOOKS,
  ...NEW_BET_LOOKS,
  ...JOB_LOOKS,
  ...CREW_LOOKS,
  ...MARS_LOOKS,
  ...EUROPA_LOOKS,
} satisfies Readonly<Record<string, Look>>;

const OWN: Readonly<Record<string, keyof typeof LOOKS>> = {
  'university-radio': 'message',
  'weather-camera': 'weather',
  'ship-tracking': 'signal',
  'space-junk': 'junk',
  'earth-photos': 'atlas',
  'rescue-job': 'rescue',
};

/** Which patch a job has. Small jobs share one by what has to be done. */
export function patchOf(mission: string): keyof typeof LOOKS {
  const [, job = ''] = mission.split('-');
  if (mission in LOOKS) return mission as keyof typeof LOOKS;
  return OWN[mission] ?? (job in LOOKS ? (job as keyof typeof LOOKS) : 'message');
}

/** The sewn patch of a job. */
export function Patch({ mission, size = 64 }: { mission: string; size?: number }) {
  const key = patchOf(mission);
  const { cloth, edge, shape, picture }: Look = LOOKS[key];
  const clip = `patch-${key}`;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="patch shrink-0"
      aria-hidden="true"
    >
      <clipPath id={clip}>
        <path d={SHAPES[shape]} />
      </clipPath>
      <path d={SHAPES[shape]} fill={cloth} />
      <g clipPath={`url(#${clip})`}>{picture}</g>
      <path d={SHAPES[shape]} fill="none" stroke={edge} strokeWidth="7" />
      {/* The thread around the edge. */}
      <path
        d={SHAPES[shape]}
        fill="none"
        stroke="#000"
        strokeOpacity="0.28"
        strokeWidth="7"
        strokeDasharray="1.200 1.800"
      />
    </svg>
  );
}
