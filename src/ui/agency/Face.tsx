/** What makes a face different from the next, so that people are known again. */
interface Look {
  readonly skin: string;
  readonly hair: string;
  readonly shirt: string;
  /** The hair behind the head and in front of it, as drawn paths. */
  readonly back?: string;
  readonly front: string;
  readonly glasses?: boolean;
  readonly beard?: string;
  readonly headset?: boolean;
}

/** How somebody feels about what is happening. */
export type Mood = 'calm' | 'happy' | 'worried' | 'angry';

const MOUTHS: Readonly<Record<Mood, string>> = {
  calm: 'M43.5 66.5 q6.5 4 13 0',
  happy: 'M41 64 q9 11 18 0 z',
  worried: 'M44 69 q6 -5 12 0',
  angry: 'M43 68 q7 -3 14 0',
};
const BROWS: Readonly<Record<Mood, string>> = {
  calm: 'M35.5 43.5 q5 -3 9.5 -0.5 M55 43 q4.5 -2.5 9.5 0.5',
  happy: 'M35 41.5 q5 -4 10 -1 M55 40.5 q5 -3 10 1',
  worried: 'M35 44 q5 -2 9.5 -4.5 M55.5 39.5 q4.5 2.5 9.5 4.5',
  angry: 'M35 40.5 q5 1 10 4 M55 44.5 q5 -3 10 -4',
};

const SHORT =
  'M27 44 C24 22 38 14 51 15 C66 15 77 25 73 45 C70 37 66 31 58 30 C46 33 34 31 27 44 Z';
const SIDE = 'M26 46 C22 20 44 9 62 17 C75 21 77 35 73 46 C71 36 66 29 60 27 C52 36 36 36 29 38 Z';
const CROPPED =
  'M28 40 C27 22 39 16 50 16 C62 16 73 22 72 40 C69 31 62 27 50 27 C38 27 31 31 28 40 Z';
const CURLS =
  'M25 46 C17 40 21 29 27 27 C26 17 37 12 43 15 C50 8 62 10 65 17 C75 17 80 28 75 34 C80 40 77 46 74 47 C72 38 67 32 60 31 C50 36 36 33 29 40 Z';
const BUN = 'M50 2 a10 9 0 1 1 -0.1 0 Z';
const LONG = 'M24 44 C20 16 40 10 50 10 C62 10 80 16 76 44 L79 82 L21 82 Z';
const BOB =
  'M24 44 C20 16 40 11 50 11 C62 11 80 16 76 44 L77 63 C70 67 62 66 60 60 L40 60 C38 66 30 67 23 63 Z';
const PARTED =
  'M27 47 C25 24 40 16 48 17 C62 14 76 25 73 47 C70 37 60 31 47 24 C42 32 33 36 27 47 Z';
const FULL_BEARD =
  'M29 52 C30 74 40 81 50 81 C60 81 70 74 71 52 C68 60 62 62 50 61 C38 62 32 60 29 52 Z';

const LOOKS: Readonly<Record<string, Look>> = {
  // The player's co-founder, who is always there.
  toni: { skin: '#d9a27a', hair: '#e0572f', shirt: '#25466f', front: SIDE, headset: true },
  'portrait-01': { skin: '#7a4a32', hair: '#1d1614', shirt: '#2f5d62', back: BUN, front: CROPPED },
  'portrait-02': {
    skin: '#e9c0a0',
    hair: '#b98a4b',
    shirt: '#37475a',
    front: SIDE,
    beard: FULL_BEARD,
  },
  'portrait-03': { skin: '#e8bd94', hair: '#1f1c1d', shirt: '#8b3f35', back: BOB, front: PARTED },
  'portrait-04': {
    skin: '#c08a62',
    hair: '#4a4543',
    shirt: '#4f6245',
    front: CROPPED,
    glasses: true,
  },
  'portrait-05': { skin: '#c98f68', hair: '#2b1b17', shirt: '#c26a2c', back: LONG, front: PARTED },
  'portrait-06': {
    skin: '#efc9ae',
    hair: '#a9a59f',
    shirt: '#3d5468',
    front: SHORT,
    beard: FULL_BEARD,
  },
  'portrait-07': { skin: '#e3b38c', hair: '#5a3524', shirt: '#54744f', front: CURLS },
  'portrait-08': {
    skin: '#5f3a28',
    hair: '#171212',
    shirt: '#274b6d',
    front: CROPPED,
    glasses: true,
  },
  'portrait-09': { skin: '#f0cdb4', hair: '#c9a062', shirt: '#5c4a6b', back: LONG, front: SIDE },
  'portrait-10': { skin: '#a56f49', hair: '#191516', shirt: '#7b5a2d', front: SIDE, glasses: true },
  'portrait-11': { skin: '#dba883', hair: '#3a241c', shirt: '#2f5d62', back: BOB, front: SHORT },
  'portrait-12': {
    skin: '#c48c64',
    hair: '#241a18',
    shirt: '#6b3d3a',
    front: CURLS,
    beard: FULL_BEARD,
  },
  'portrait-13': { skin: '#efc7aa', hair: '#7a3d22', shirt: '#37475a', back: BUN, front: PARTED },
  'portrait-14': { skin: '#b57f5a', hair: '#201817', shirt: '#4f6245', back: LONG, front: CROPPED },
};

/** The picture on the badge of a leader. */
export function Face({ portrait, mood = 'calm' }: { portrait: string; mood?: Mood }) {
  const look = LOOKS[portrait];
  if (!look) return null;
  const { skin, hair, shirt } = look;
  return (
    <svg viewBox="0 0 100 112" aria-hidden="true">
      {look.back && <path d={look.back} fill={hair} />}
      <path d="M8 112 C9 91 25 86 39 83 L61 83 C75 86 91 91 92 112 Z" fill={shirt} />
      <path d="M40 66 h20 v18 c-4 9 -16 9 -20 0 Z" fill={skin} />
      <path d="M40 72 c6 8 14 8 20 0 v6 c-5 6 -15 6 -20 0 Z" fill="#000" opacity="0.18" />
      <path
        d="M38 82 l12 13 l12 -13 l6 3 l-13 20 l-5 -7 l-5 7 l-13 -20 Z"
        fill="#000"
        opacity="0.22"
      />
      <ellipse cx="27.5" cy="51" rx="4" ry="6.5" fill={skin} />
      <ellipse cx="72.5" cy="51" rx="4" ry="6.5" fill={skin} />
      <path
        d="M28 42 C28 24 38 19 50 19 C62 19 72 24 72 42 C73 62 63 77 50 77 C37 77 27 62 28 42 Z"
        fill={skin}
      />
      <path
        d="M56 19 C67 21 72 28 72 42 C73 62 63 77 52 77 C64 66 66 40 56 19 Z"
        fill="#000"
        opacity="0.09"
      />
      {look.beard && <path d={look.beard} fill={hair} />}
      <path d={look.front} fill={hair} />
      <path d={BROWS[mood]} fill="none" stroke={hair} strokeWidth="2.4" />
      <circle cx="40.5" cy="49.5" r="2.3" fill="#1c1a1a" />
      <circle cx="59.5" cy="49.5" r="2.3" fill="#1c1a1a" />
      <path
        d="M50 50 l-2.5 9 h4"
        fill="none"
        stroke="#000"
        strokeOpacity="0.32"
        strokeWidth="1.8"
      />
      <path
        d={MOUTHS[mood]}
        fill={mood === 'happy' ? '#fff' : 'none'}
        stroke="#5e2a22"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {look.headset && (
        <g fill="none" stroke="#10182a" strokeWidth="4" strokeLinecap="round">
          <path d="M26 48 C24 6 76 6 74 48" />
          <path d="M27 56 C27 70 34 74 42 74" strokeWidth="2.4" />
          <path d="M26 45 v13 M74 45 v13" strokeWidth="8" />
        </g>
      )}
      {look.glasses && (
        <g fill="none" stroke="#20282b" strokeWidth="1.8">
          <rect x="33" y="44" width="14.5" height="11" rx="4" />
          <rect x="52.5" y="44" width="14.5" height="11" rx="4" />
          <path d="M47.5 48 h5" />
        </g>
      )}
    </svg>
  );
}
