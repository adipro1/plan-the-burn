import type { Look } from '../agency/Patch.tsx';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const CREAM = '#f3f0e6';
const NIGHT = '#12203a';
const GOLD = '#ffcf5a';
const RED = '#d8432f';

/** The crew capsule from the side, 40 wide and 34 high, with its heat shield below. */
const capsule = (at: string, windows: readonly number[] = [0]) => (
  <g transform={at}>
    <path d="M-7-17H7l13 28c-12 6-28 6-40 0z" fill={CREAM} />
    <path d="M1-17h6l13 28c-5 3-12 4.500-19 4.500z" fill="#cfd5dc" />
    <path d="M-9-13H9l2 4h-22z" fill={RED} />
    <path d="M-20 11c12 6 28 6 40 0l-3 6c-9 5-25 5-34 0z" fill="#5a3a28" />
    {windows.map((x) => (
      <g key={x}>
        <circle cx={x} cy="0" r="5.500" fill="#5a6475" />
        <circle cx={x} cy="0" r="3.700" fill={GOLD} />
      </g>
    ))}
  </g>
);
/** One helmet with whoever looks out of it. The dummy has the crosses of a crash test. */
const helmet = (at: string, face: string, dummy = false) => (
  <g transform={at}>
    <path d="M-16 50V28c0-13 7-18 16-18s16 5 16 18v22z" fill={dummy ? '#c8521f' : CREAM} />
    <circle r="15" fill={CREAM} />
    <path d="M0-15a15 15 0 010 30c7-7 7-23 0-30z" fill="#cfd5dc" />
    <path d="M-11-3c0-10 22-10 22 0v4c0 12-22 12-22 0z" fill={face} />
    {dummy ? (
      <>
        <circle cx="-4.500" cy="-1" r="3.200" fill="#fff" />
        <circle cx="4.500" cy="-1" r="3.200" fill="#fff" />
        <circle cx="-3.500" cy="0" r="1.600" fill={NIGHT} />
        <circle cx="3.500" cy="-2" r="1.600" fill={NIGHT} />
        <path d="M-4 6h8" stroke={NIGHT} strokeWidth="1.600" {...line} />
      </>
    ) : (
      <>
        <circle cx="-4" cy="-1" r="1.700" fill={NIGHT} />
        <circle cx="4" cy="-1" r="1.700" fill={NIGHT} />
        <path d="M-4 4q4 4 8 0" stroke={NIGHT} strokeWidth="1.800" {...line} />
      </>
    )}
  </g>
);
const star = (x: number, y: number, r = 2) => (
  <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r={r} fill="#fff" />
);

const earth = (sea: string) => <path d="M0 80q50-22 100 0v20H0z" fill={sea} />;
/** The core of the own station, from the side. What a flight brings hangs beside it. */
const core = (
  <>
    <path d="M30 42h40l5 5v12l-5 5H30l-5-5V47z" fill={CREAM} />
    <path d="M25 54h50v5l-5 5H30l-5-5z" fill="#cfd5dc" />
    <path d="M44 42h5v22h-5z" fill={RED} />
  </>
);
const wing = (x: number, y: number, wide: number) => (
  <path d={`M${String(x)} ${String(y)}h${String(wide)}v11h-${String(wide)}z`} fill="#3f7fd0" />
);
const module = (cloth: string, edge: string, picture: Look['picture']): Look => ({
  cloth,
  edge,
  shape: 'square',
  picture: (
    <>
      {[star(18, 22), star(82, 28, 1.6), star(60, 14, 1.5)]}
      {earth('#2f86c9')}
      {core}
      {picture}
    </>
  ),
});

/** Patches of the flights with people, and of the ones that went before them. */
export const CREW_LOOKS = {
  /** He never blinks. */
  'dummy-first': {
    cloth: '#2f6f9f',
    edge: GOLD,
    shape: 'shield',
    picture: (
      <>
        <path d="M0 78q50-16 100 0v22H0z" fill="#17466b" />
        {helmet('translate(50 44) scale(1.35)', '#d8a768', true)}
        <path
          d="M22 30l7 7M29 30l-7 7M71 30l7 7M78 30l-7 7"
          stroke={GOLD}
          strokeWidth="3"
          {...line}
        />
      </>
    ),
  },
  /** One person over the whole Earth, and the Sun comes up behind. */
  'first-human': {
    cloth: '#101a3a',
    edge: '#ff8a3d',
    shape: 'round',
    picture: (
      <>
        {[star(22, 34), star(78, 30, 2.4), star(30, 20, 1.5), star(68, 16, 1.6)]}
        <circle cx="50" cy="72" r="19" fill="#ffe27a" />
        <path
          d="M50 48v-7M34 54l-5-5M66 54l5-5M26 66l-7-2M74 66l7-2"
          stroke="#ffe27a"
          strokeWidth="3.500"
          {...line}
        />
        <path d="M0 78c30-14 70-14 100 0v22H0z" fill="#2f86c9" />
        <path
          d="M22 78c8-6 18-5 22 0s-4 9-12 9-16-4-10-9zM62 80c6-5 15-3 17 2s-6 8-12 6-9-4-5-8z"
          fill="#4fae6a"
        />
        {capsule('translate(50 32) scale(1.05)')}
      </>
    ),
  },
  /** Three seats, and only one of them knows how to sit. */
  'dummy-three': {
    cloth: '#8f5a2c',
    edge: CREAM,
    shape: 'square',
    picture: (
      <>
        {[22, 78].map((x) => (
          <g key={x} transform={`translate(${String(x)} 62)`}>
            <path d="M-13 28c-4-24 2-36 13-36s17 12 13 36z" fill="#e2cfa0" />
            <path d="M0-8c11 0 17 12 13 36H4c4-14 3-28-4-36z" fill="#c4ab74" />
            <path d="M-15-8h30l-3-5H-12zM-9-13c0-13 18-13 18 0z" fill={RED} />
          </g>
        ))}
        {helmet('translate(50 48) scale(1.25)', '#d8a768', true)}
      </>
    ),
  },
  /** Three of them, and seven days. */
  'week-above': {
    cloth: '#24508c',
    edge: '#8ff0c0',
    shape: 'round',
    picture: (
      <>
        <path d="M0 82q50-14 100 0v18H0z" fill="#2f86c9" />
        {helmet('translate(28 56)', '#e8b98c')}
        {helmet('translate(72 56)', '#8a5a3a')}
        {helmet('translate(50 46) scale(1.12)', '#f2cda4')}
        {[23, 32, 41, 50, 59, 68, 77].map((x, i) => (
          <circle key={x} cx={x} cy={24 - 7 * Math.sin((i / 6) * Math.PI)} r="3.200" fill={GOLD} />
        ))}
      </>
    ),
  },
  /** It has legs, and nobody in it yet. */
  'moon-lander-up': {
    cloth: '#2b2f4a',
    edge: '#cfd5dc',
    shape: 'shield',
    picture: (
      <>
        {[star(24, 24), star(78, 22, 2.4), star(68, 40, 1.4)]}
        <path d="M0 84q50-14 100 0v16H0z" fill="#aeb4bd" />
        <path d="M34 60L24 80M66 60l10 20M50 62v16" stroke={GOLD} strokeWidth="4" {...line} />
        <path d="M32 46h36l4 16H28z" fill={GOLD} />
        <path d="M38 24h24l6 22H32z" fill={CREAM} />
        <circle cx="50" cy="36" r="6" fill={NIGHT} />
      </>
    ),
  },
  /** Two sets of footprints, and the Earth over them. */
  'moon-crew': {
    cloth: NIGHT,
    edge: GOLD,
    shape: 'round',
    picture: (
      <>
        {[star(24, 34), star(74, 22), star(82, 46, 1.5)]}
        <circle cx="46" cy="28" r="13" fill="#2f86c9" />
        <path d="M38 24q8-8 14 0t-6 8q-8 2-8-8z" fill="#4fae6a" />
        <path d="M0 60q50-16 100 0v40H0z" fill="#b9bec6" />
        {[0, 1, 2].map((i) => (
          <g key={i} fill="#6d7480">
            <ellipse cx={34 + i * 9} cy={88 - i * 11} rx="4.500" ry="6" />
            <ellipse cx={52 + i * 7} cy={90 - i * 11} rx="4.500" ry="6" />
          </g>
        ))}
      </>
    ),
  },
  'module-living': module('#24508c', GOLD, <path d="M75 45h20v16H75z" fill={GOLD} />),
  'module-power': module(
    '#17305c',
    '#7fc4ff',
    <>
      <path d="M48 20h4v22h-4z" fill="#cfd5dc" />
      {wing(12, 18, 34)}
      {wing(54, 18, 34)}
    </>,
  ),
  'module-greenhouse': module(
    '#1f5a4a',
    '#8ff0c0',
    <>
      <path d="M36 42V28q14-14 28 0v14z" fill="#d6f5e4" />
      <path d="M50 42V28M50 36q-9 0-9-8 9 0 9 8zM50 33q8 0 8-7-8 0-8 7z" fill="#4fae6a" />
    </>,
  ),
  'module-cupola': module(
    '#4a2f6b',
    GOLD,
    <>
      <path d="M36 64h28l-6 13H42z" fill="#7fc4ff" />
      <path d="M46 64l1 13M54 64l-1 13" stroke={NIGHT} strokeWidth="2" {...line} />
    </>,
  ),
  'module-dock': module(
    '#7a3b2c',
    CREAM,
    <>
      <path d="M75 48h9v10h-9z" fill="#cfd5dc" />
      <circle cx="88" cy="53" r="8" fill="none" stroke={GOLD} strokeWidth="4" />
    </>,
  ),
  /** The mustard. */
  'station-supplies': {
    cloth: '#8a5a1f',
    edge: CREAM,
    shape: 'round',
    picture: (
      <>
        <path d="M40 34h20l4 10v38H36V44z" fill={GOLD} />
        <path d="M46 20h8l3 14H43z" fill={RED} />
        <path d="M36 54h28v16H36z" fill={CREAM} />
        <path d="M42 62h16" stroke={NIGHT} strokeWidth="3" {...line} />
      </>
    ),
  },
  /** Two beds, and the window between them. */
  'station-crew': {
    cloth: '#2f5f6f',
    edge: GOLD,
    shape: 'shield',
    picture: (
      <>
        {helmet('translate(32 48)', '#e8b98c')}
        {helmet('translate(68 48)', '#9a6a48')}
        {star(50, 22, 3)}
      </>
    ),
  },
  /** Somebody with a hat has paid for the seat in the middle. */
  'station-guest': {
    cloth: '#5a2140',
    edge: GOLD,
    shape: 'round',
    picture: (
      <>
        {helmet('translate(50 54) scale(1.2)', '#e8b98c')}
        <path d="M34 36h32v5H34zM40 16h20v20H40z" fill={NIGHT} />
        <path d="M40 30h20v5H40z" fill={GOLD} />
      </>
    ),
  },
} satisfies Readonly<Record<string, Look>>;
