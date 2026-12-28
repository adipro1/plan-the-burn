import type { ReactNode } from 'react';
import { LEADERS } from '../../data/company/leaders.ts';
import type { Nature } from '../../data/company/moments.ts';

/** How somebody feels about what is happening. */
export type Mood = 'calm' | 'happy' | 'worried' | 'angry';

/** What makes a person different from the next: the silhouette first, then the details. */
export interface Look {
  readonly skin: string;
  readonly hair: string;
  /** Where the eyebrows are darker or lighter than the hair. */
  readonly brows?: string;
  /** Shape of the head. */
  readonly head: string;
  /** Thickness of the eyebrows. */
  readonly brow: number;
  readonly nose: 'small' | 'long' | 'round' | 'wide' | 'sharp';
  /** Things behind the head, such as long hair. */
  readonly behind?: ReactNode;
  /** The clothes from the shoulders down. */
  readonly clothes: ReactNode;
  /** On the skin, under the eyes and the mouth: freckles, a beard, a plaster. */
  readonly onSkin?: ReactNode;
  /** Glasses move with the eyes when somebody looks to the side. */
  readonly glasses?: ReactNode;
  /** Hair in front, hats, headsets. */
  readonly top: ReactNode;
  /** For people who are not in the crew. The others have theirs in the data of the leaders. */
  readonly nature?: Nature;
}

export const HEADS = {
  oval: 'M27 44C27 26 37 18 50 18S73 26 73 44C74 64 64 80 50 80S26 64 27 44Z',
  long: 'M29 42C29 25 38 17 50 17S71 25 71 42C72 66 64 84 50 84S28 66 29 42Z',
  square: 'M26 42C26 26 36 18 50 18S74 26 74 42V60C74 73 64 80 50 80S26 73 26 60Z',
  round: 'M24 47C24 29 35 19 50 19S76 29 76 47C77 67 65 79 50 79S23 67 24 47Z',
  heart: 'M26 41C26 26 36 18 50 18S74 26 74 41C75 58 61 81 50 81S25 58 26 41Z',
} as const;

const NAVY = '#16253d';
export const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const SHOULDERS = 'M4 112C5 93 20 86 38 83H62C80 86 95 93 96 112Z';

/** An overall with straps and brass buttons over a shirt. */
export const overall = (shirt: string, cloth: string) => (
  <>
    <path d={SHOULDERS} fill={shirt} />
    <path d="M38 83C42 92 58 92 62 83L66 85C61 98 39 98 34 85Z" fill="#000" opacity=".2" />
    <path d="M21 88l9-3 5 17h30l5-17 9 3-3 24H24Z" fill={cloth} />
    <circle cx="33" cy="101" r="3" fill="#ffcf5a" />
    <circle cx="67" cy="101" r="3" fill="#ffcf5a" />
  </>
);
/** An open white coat over something of its own colour. */
export const labCoat = (under: string) => (
  <>
    <path d={SHOULDERS} fill="#eef3f8" />
    <path d="M36 83L50 112 64 83 58 82H42Z" fill={under} />
    <path
      d="M36 82L28 87 34 98 31 101 47 112H50L38 87ZM64 82L72 87 66 98 69 101 53 112H50L62 87Z"
      fill="#cfd9e6"
    />
    <path d="M74 101h10v9H74Z" fill="#cfd9e6" />
    <path d="M77 97v8" stroke="#d8432f" strokeWidth="2.6" />
    <path d="M81 98v7" stroke="#2f86c9" strokeWidth="2.6" />
  </>
);
/** A shirt with a collar, and a badge on a band for those who sit in mission control. */
export const shirt = (cloth: string, collar: string, extra?: ReactNode) => (
  <>
    <path d={SHOULDERS} fill={cloth} />
    <path d="M38 82L50 95 41 104 31 87ZM62 82L50 95 59 104 69 87Z" fill={collar} />
    {extra}
  </>
);
export const jumper = (cloth: string, stripe?: string) => (
  <>
    <path d={SHOULDERS} fill={cloth} />
    {stripe && <path d="M7 101C30 95 70 95 93 101l2 7C70 102 30 102 5 108Z" fill={stripe} />}
    <path d="M36 80C38 91 62 91 64 80l3 6C64 98 36 98 33 86Z" fill={stripe ?? cloth} />
    <path
      d="M33 86C36 98 64 98 67 86"
      stroke="#000"
      strokeOpacity=".22"
      strokeWidth="2"
      {...line}
    />
  </>
);

export const helmet = (color: string, shade: string) => (
  <>
    <path d="M23 35C22 12 36 4 50 4S78 12 77 35Z" fill={color} />
    <path d="M58 5C71 8 78 17 77 35H67C68 22 65 12 58 5Z" fill={shade} />
    <path d="M44 4.500h12V30H44Z" fill={shade} />
    <path d="M45.500 4h7V29h-7Z" fill={color} />
    <path d="M18 34C30 28 70 28 82 34c1 4-1 5-3 5C65 34 35 34 21 39c-2 0-4-1-3-5Z" fill={color} />
    <path d="M21 39C35 34 65 34 79 39 65 36.500 35 36.500 21 39Z" fill={shade} />
  </>
);
const headset = (color = NAVY, ear = '#5cc0ff') => (
  <>
    <path d="M25 48C22 6 78 6 75 48" stroke={color} strokeWidth="5" {...line} />
    <path d="M25 58C27 72 34 76 42 75" stroke={color} strokeWidth="3" {...line} />
    <rect x="18" y="42" width="11" height="19" rx="5.500" fill={color} />
    <rect x="71" y="42" width="11" height="19" rx="5.500" fill={color} />
    <path d="M22 47v9M78 47v9" stroke={ear} strokeWidth="2.500" {...line} />
    <rect x="39" y="72.500" width="8" height="5" rx="2.500" fill={color} />
  </>
);
const goggles = (y: number, band = NAVY) => (
  <g transform={`translate(0 ${String(y)})`}>
    <path d="M24 8C38 2 62 2 76 8" stroke={band} strokeWidth="6" {...line} />
    <circle cx="39" cy="6" r="10" fill={band} />
    <circle cx="61" cy="6" r="10" fill={band} />
    <circle cx="39" cy="6" r="7" fill="#7fd0f5" />
    <circle cx="61" cy="6" r="7" fill="#7fd0f5" />
    <path d="M35 7l5-5M57 7l5-5" stroke="#fff" strokeWidth="2.400" {...line} />
  </g>
);
/** Tucked behind the left ear, so it sticks out to the side. */
const pencil = (
  <g transform="translate(77 40) rotate(-62)">
    <path d="M-13-2.600H9V2.600H-13Z" fill="#ffb71b" />
    <path d="M9-2.600L16 0 9 2.600Z" fill="#f0d5a8" />
    <path d="M13.500-1L16 0 13.500 1Z" fill="#26221f" />
    <path d="M-17-2.600h4V2.600h-4Z" fill="#ef7d72" />
  </g>
);
export const roundGlasses = (color: string, r = 8.5) => (
  <g stroke={color} strokeWidth="2.600" {...line}>
    <circle cx="40.500" cy="49" r={r} fill="#fff" fillOpacity=".14" />
    <circle cx="59.500" cy="49" r={r} fill="#fff" fillOpacity=".14" />
    <path d="M48.500 48q1.500-1.500 3 0" />
  </g>
);
const squareGlasses = (color: string) => (
  <g stroke={color} strokeWidth="2.800" {...line}>
    <rect x="30.500" y="42" width="17.500" height="13.500" rx="3" fill="#fff" fillOpacity=".14" />
    <rect x="52" y="42" width="17.500" height="13.500" rx="3" fill="#fff" fillOpacity=".14" />
    <path d="M48 46.500h4" />
  </g>
);
export const freckles = (color: string) => (
  <g fill={color}>
    {[
      [32, 57],
      [36, 59.5],
      [33, 61.5],
      [64, 59.5],
      [68, 57],
      [67, 61.5],
    ].map(([x, y]) => (
      <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r="1.100" />
    ))}
  </g>
);

export const LOOKS: Readonly<Record<string, Look>> = {
  // The player's co-founder: hair in all directions, freckles, and a flight jacket from a flea market.
  toni: {
    skin: '#f0b98d',
    hair: '#e4552b',
    brows: '#a8340f',
    head: HEADS.round,
    brow: 4,
    nose: 'round',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#2f7fc4" />
        <path d="M38 82L50 112 62 82Z" fill="#fff" />
        <path d="M44 90h12M46 97h8" stroke="#e4552b" strokeWidth="3" />
        <path
          d="M37 81L25 87 33 103 46 112H50L39 86ZM63 81L75 87 67 103 54 112H50L61 86Z"
          fill="#f4e7cf"
        />
        <circle cx="80" cy="102" r="7" fill="#ffb71b" />
        <path d="M76 104l4-7 4 7Z" fill="#16253d" />
      </>
    ),
    onSkin: freckles('#c9763f'),
    top: (
      <>
        <path
          d="M23 46C17 40 15 31 21 27 16 22 21 14 27 16 26 8 35 5 39 9 41 1 52 0 55 6 60 0 71 3 70 11 78 9 84 17 79 23 86 27 84 38 77 45 77 36 73 31 67 30 69 27 68 25 67 23 60 33 45 34 37 29 38 33 36 35 34 36 28 37 25 41 23 46Z"
          fill="#e4552b"
        />
        <path
          d="M30 22C36 14 42 14 47 17M55 13C61 11 66 14 69 19"
          stroke="#ff8a55"
          strokeWidth="3.500"
          {...line}
        />
      </>
    ),
  },
  // Mira, the perfectionist: a bun without one loose hair, and a pencil through it.
  'portrait-01': {
    skin: '#8a5638',
    hair: '#231815',
    head: HEADS.heart,
    brow: 2.6,
    nose: 'small',
    behind: (
      <>
        <path d="M38 13C35-4 65-4 62 13Z" fill="#231815" />
        <path d="M33 13L69 2" stroke="#ffb71b" strokeWidth="4" strokeLinecap="round" />
        <path d="M66 3l7-3-4 5Z" fill="#f0d5a8" />
      </>
    ),
    clothes: shirt('#f4f7fb', '#d5dfeb', <path d="M47 95h6l2 17H45Z" fill="#1f8f86" />),
    top: (
      <path
        d="M26 45C22 22 34 11 50 11S78 22 74 45C73 34 67 27 50 25 33 27 27 34 26 45Z"
        fill="#231815"
      />
    ),
    glasses: (
      <g stroke="#ffcf5a" strokeWidth="2.600" {...line}>
        <path
          d="M30 43l18 1.500c0 8-3 11-8 11s-9-4-10-12.500ZM70 43l-18 1.500c0 8 3 11 8 11s9-4 10-12.500Z"
          fill="#fff"
          fillOpacity=".12"
        />
        <path d="M48 46h4" />
      </g>
    ),
  },
  // Tomas, the daredevil: goggles, a storm of a beard and a plaster.
  'portrait-02': {
    skin: '#f0c19c',
    hair: '#d99a3d',
    brows: '#9a6418',
    head: HEADS.square,
    brow: 4.4,
    nose: 'wide',
    clothes: jumper('#3a4f6b', '#d8432f'),
    onSkin: (
      <>
        <path
          d="M25 48C23 72 30 91 50 93 70 91 77 72 75 48 73 56 69 59 64 60 57 57 43 57 36 60 31 59 27 56 25 48Z"
          fill="#d99a3d"
        />
        <g transform="rotate(-24 67 54)">
          <rect x="60" y="51.500" width="14" height="6" rx="3" fill="#f7dfbf" />
          <path d="M65 51.500h4v6h-4Z" fill="#e8b98a" />
        </g>
      </>
    ),
    top: (
      <>
        <path
          d="M25 46C21 30 26 20 33 19 32 9 46 3 58 8 71 6 81 20 75 46 74 36 71 31 66 29 54 31 40 30 34 27 29 32 26 37 25 46Z"
          fill="#d99a3d"
        />
        {goggles(19)}
      </>
    ),
  },
  // Yuki, the worrier: a fringe to hide behind.
  'portrait-03': {
    skin: '#f3cda6',
    hair: '#1b1c26',
    head: HEADS.oval,
    brow: 2.6,
    nose: 'small',
    behind: (
      <path
        d="M19 46C15 14 36 7 50 7S85 14 81 46L84 74C76 80 68 78 65 72H35C32 78 24 80 16 74Z"
        fill="#1b1c26"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#d9634e" />
        <path d="M35 76H65V90C60 95 40 95 35 90Z" fill="#e8806a" />
        <path d="M35 82H65" stroke="#000" strokeOpacity=".16" strokeWidth="2" />
      </>
    ),
    top: (
      <>
        <path d="M23 48C19 20 35 10 50 10S81 20 77 48L73 47 72 37H28L27 47Z" fill="#1b1c26" />
        <path d="M40 24v13M52 23v14M63 25v12" stroke="#3a3d52" strokeWidth="1.800" />
        {pencil}
      </>
    ),
  },
  // Farid, the coin counter: hardly any hair, a fine moustache and a bow tie.
  'portrait-04': {
    skin: '#c98d62',
    hair: '#6d655f',
    head: HEADS.long,
    brow: 4,
    nose: 'long',
    clothes: shirt(
      '#4d6b4a',
      '#f4f7fb',
      <path d="M50 96L38 89v14ZM50 96l12-7v14Z" fill="#d8432f" />,
    ),
    onSkin: (
      <path
        d="M50 61C44 57 36 60 31 67 38 69 46 69 50 65 54 69 62 69 69 67 64 60 56 57 50 61Z"
        fill="#6d655f"
      />
    ),
    top: (
      <>
        <path d="M29 53C22 50 21 34 28 29L31 44ZM71 53C78 50 79 34 72 29L69 44Z" fill="#6d655f" />
        <path
          d="M41 21C46 18 54 18 60 21"
          stroke="#fff"
          strokeOpacity=".4"
          strokeWidth="3.500"
          {...line}
        />
      </>
    ),
    glasses: squareGlasses('#2a2f3a'),
  },
  // Lupe, the daredevil of the hall: a red scarf, a long plait and gold rings.
  'portrait-05': {
    skin: '#cf9067',
    hair: '#33201b',
    head: HEADS.heart,
    brow: 3.6,
    nose: 'sharp',
    behind: (
      <>
        <path
          d="M22 44C18 20 34 10 50 10S82 20 78 44L80 62C72 66 66 62 66 58H34C34 62 28 66 20 62Z"
          fill="#33201b"
        />
        <path
          d="M76 58c10 4 11 12 7 17 6 5 5 13 0 17 4 5 2 12-3 16l-9-6c4-5 3-9 0-13 4-5 3-10 0-14 3-6 3-11 0-14Z"
          fill="#4a2f27"
        />
      </>
    ),
    clothes: overall('#f0a63a', '#2b4a78'),
    onSkin: (
      <g stroke="#ffcf5a" strokeWidth="2.600" fill="none">
        <circle cx="25" cy="64" r="5" />
        <circle cx="75" cy="64" r="5" />
      </g>
    ),
    top: (
      <>
        <path d="M24 39C22 18 36 8 50 8S78 18 76 39C66 27 34 27 24 39Z" fill="#d8432f" />
        <path d="M66 12c7-8 16-7 17-2s-8 7-13 7c6 2 9 8 5 11s-10-5-11-11Z" fill="#b5301f" />
        <g fill="#ffd9c9">
          <circle cx="36" cy="24" r="1.900" />
          <circle cx="47" cy="17" r="1.900" />
          <circle cx="58" cy="23" r="1.900" />
          <circle cx="42" cy="31" r="1.700" />
        </g>
      </>
    ),
  },
  // Anselm, the grumbler: a helmet from another time and a moustache to speak through.
  'portrait-06': {
    skin: '#eab795',
    hair: '#d5d8dc',
    head: HEADS.square,
    brow: 5.4,
    nose: 'round',
    clothes: overall('#7d8896', '#8a5a34'),
    onSkin: (
      <>
        <path d="M24 46C23 57 25 63 28 66L31 48ZM76 46C77 57 75 63 72 66L69 48Z" fill="#d5d8dc" />
        <path d="M34 58l4 1.500M66 58l-4 1.500" stroke="#b87f60" strokeWidth="1.800" {...line} />
      </>
    ),
    top: helmet('#ffc531', '#e09c0c'),
  },
  // Noa, the dreamer: a woolly hat and curls that will not stay under it.
  'portrait-07': {
    skin: '#eebb92',
    hair: '#8a4a2a',
    head: HEADS.round,
    brow: 3,
    nose: 'small',
    behind: (
      <path
        d="M22 35C12 36 11 47 17 50 9 54 11 65 18 66 16 74 26 79 32 74H68C74 79 84 74 82 66 89 65 91 54 83 50 89 47 88 36 78 35Z"
        fill="#8a4a2a"
      />
    ),
    clothes: overall('#e9e4d6', '#3f8f7f'),
    onSkin: freckles('#c47f55'),
    top: (
      <>
        <path
          d="M28 33c-6 1-9 7-6 11 5 1 9-3 9-7 5 2 10-1 11-6ZM72 33c6 1 9 7 6 11-5 1-9-3-9-7-5 2-10-1-11-6Z"
          fill="#8a4a2a"
        />
        <path d="M23 34C21 11 36 3 50 3S79 11 77 34Z" fill="#2aa198" />
        <path d="M21 27C36 21 64 21 79 27v9C64 30 36 30 21 36Z" fill="#1c7a73" />
        <path
          d="M34 8c-3 5-4 9-4 14M50 3v18M66 8c3 5 4 9 4 14"
          stroke="#1c7a73"
          strokeWidth="2"
          {...line}
        />
        <circle cx="50" cy="3" r="5.500" fill="#f4e7cf" />
      </>
    ),
  },
  // Kofi, the coin counter of the hall: a white helmet without a scratch, and a pencil.
  'portrait-08': {
    skin: '#5f3b29',
    hair: '#15100f',
    head: HEADS.long,
    brow: 3.6,
    nose: 'wide',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#274b6d" />
        <path d="M38 82L50 95 41 104 31 87ZM62 82L50 95 59 104 69 87Z" fill="#3a678f" />
        <path d="M17 89l12-4 8 27H15ZM83 89l-12-4-8 27H85Z" fill="#ff8a3d" />
        <path d="M22 93l8-2 6 21h-6ZM78 93l-8-2-6 21h6Z" fill="#ffe9a8" />
      </>
    ),
    onSkin: (
      <path
        d="M38 63C40 60 60 60 62 63L63 73C61 85 39 85 37 73ZM43 64.500C41 74 59 74 57 64.500Z"
        fill="#15100f"
        fillRule="evenodd"
      />
    ),
    glasses: roundGlasses('#e8c25a', 8),
    top: (
      <>
        {helmet('#f4f7fb', '#c3d0de')}
        {pencil}
      </>
    ),
  },
  // Sunniva, the daredevil of the lab: the last experiment is still in her hair.
  'portrait-09': {
    skin: '#f6d2b8',
    hair: '#f2dc9b',
    brows: '#b98a3a',
    head: HEADS.heart,
    brow: 3,
    nose: 'sharp',
    behind: (
      <path
        d="M20 60L10 56 18 48 5 40 18 35 8 22 23 23 20 8 33 15 38 1 47 11 56-1 61 12 74 3 74 18 90 14 82 29 96 34 83 42 93 53 81 56 84 67 70 62H30Z"
        fill="#f2dc9b"
      />
    ),
    clothes: labCoat('#6a3fa0'),
    onSkin: (
      <path d="M29 58c5-2 9 1 13 3-3 4-10 4-13-3ZM65 63l7-3-2 6Z" fill="#4b4f5c" opacity=".55" />
    ),
    top: (
      <>
        <path
          d="M26 44C24 24 36 14 50 14S76 24 74 44L68 31 62 37 55 29 47 36 40 29 34 37Z"
          fill="#f2dc9b"
        />
        {goggles(17, '#3c2a5c')}
      </>
    ),
  },
  // Ravi, the dreamer of the lab: hair and thoughts fall to one side.
  'portrait-10': {
    skin: '#ab7650',
    hair: '#211a1c',
    head: HEADS.long,
    brow: 3.6,
    nose: 'long',
    clothes: (
      <>
        {labCoat('#2f86c9')}
        <path d="M33 80C38 92 62 92 67 80l4 7C64 101 36 101 29 87Z" fill="#ff8a3d" />
        <path d="M36 94l12 3-2 15H33Z" fill="#e5701f" />
      </>
    ),
    glasses: roundGlasses('#d8432f', 9.5),
    top: (
      <path
        d="M28 48C22 38 22 22 33 14 45 3 66 5 74 16 82 26 78 40 73 48 73 38 70 31 64 27 60 38 46 44 32 38 33 36 34 34 34 32 30 36 28 41 28 48Z"
        fill="#211a1c"
      />
    ),
  },
  // Elif, the perfectionist of the lab: not one crease in the scarf.
  'portrait-11': {
    skin: '#e6b48d',
    hair: '#3a241c',
    head: HEADS.oval,
    brow: 3.2,
    nose: 'sharp',
    behind: (
      <path
        d="M50 3C24 3 14 26 17 52 18 74 24 88 30 96H70C76 88 82 74 83 52 86 26 76 3 50 3Z"
        fill="#12907c"
      />
    ),
    clothes: (
      <>
        {labCoat('#0d6f60')}
        <path d="M22 74H78C82 92 66 104 50 104S18 92 22 74Z" fill="#12907c" />
        <path d="M27 86C38 96 60 97 74 87" stroke="#0d6f60" strokeWidth="2.500" {...line} />
      </>
    ),
    top: (
      <>
        <path
          d="M50 3C26 3 16 24 19 50 20 68 30 83 50 88 70 83 80 68 81 50 84 24 74 3 50 3ZM50 24C65 24 71 33 71 47 71 66 62 79 50 79S29 66 29 47C29 33 35 24 50 24Z"
          fill="#17a68f"
          fillRule="evenodd"
        />
        <path
          d="M27 24C34 13 56 9 70 19M23 40C24 34 26 30 28 27"
          stroke="#0d7f6d"
          strokeWidth="2.200"
          {...line}
        />
        <circle cx="75" cy="67" r="3.200" fill="#ffcf5a" />
      </>
    ),
  },
  // Mateo, the grumbler of mission control: a beard, and a shirt that is happier than he is.
  'portrait-12': {
    skin: '#c98f66',
    hair: '#2a1d1a',
    head: HEADS.square,
    brow: 5,
    nose: 'wide',
    clothes: shirt(
      '#1f8f86',
      '#2cb3a7',
      <g fill="#ffcf5a">
        <path d="M17 97l3 5 5-2-3 5 4 4-6-1-2 4-2-5-5 0 4-4Z" />
        <path d="M81 95l3 5 5-2-3 5 4 4-6-1-2 4-2-5-5 0 4-4Z" fill="#ff8a6e" />
        <path d="M66 104l2 3 4-1-3 3 2 3h-8l1-3-2-2Z" />
      </g>,
    ),
    onSkin: (
      <path
        d="M26 48C25 72 32 88 50 88S75 72 74 48C72 55 69 58 65 59 56 55 44 55 35 59 31 58 28 55 26 48Z"
        fill="#2a1d1a"
      />
    ),
    top: (
      <>
        <path
          d="M25 45C17 42 17 32 23 30 18 22 27 14 33 17 34 8 46 6 50 11 55 5 67 8 67 16 75 13 83 22 77 30 83 33 82 42 75 45 74 37 71 33 66 32 56 36 44 36 34 32 29 34 26 38 25 45Z"
          fill="#2a1d1a"
        />
        {headset('#10182a', '#ffb71b')}
      </>
    ),
  },
  // Hana, the worrier of mission control: big glasses, and hair that has given up.
  'portrait-13': {
    skin: '#f5d0b2',
    hair: '#a8452a',
    head: HEADS.oval,
    brow: 2.8,
    nose: 'small',
    behind: <path d="M37 15C27 12 30 2 39 3 43-2 58-3 61 3 70 3 71 13 62 15Z" fill="#a8452a" />,
    clothes: jumper('#5b6fa8', '#8fa3dc'),
    top: (
      <>
        <path
          d="M26 47C21 24 35 10 50 10S79 24 74 47C73 37 68 30 58 26 52 33 38 35 31 34 28 37 27 41 26 47Z"
          fill="#a8452a"
        />
        <path
          d="M28 35c-4 5-5 12-3 18M71 33c5 6 5 13 3 20M44 10c-3-4-8-5-11-3"
          stroke="#a8452a"
          strokeWidth="2.200"
          {...line}
        />
        {headset('#26345c', '#43d692')}
      </>
    ),
    glasses: roundGlasses('#26345c', 10),
  },
  // Tala, the dreamer of mission control: two plaits and a star.
  'portrait-14': {
    skin: '#bb8158',
    hair: '#241b1d',
    head: HEADS.round,
    brow: 3,
    nose: 'round',
    behind: (
      <>
        <path d="M22 44C16 16 34 8 50 8S84 16 78 44L80 60H20Z" fill="#241b1d" />
        <path
          d="M22 54c-9 5-10 12-6 17-6 4-6 11-2 15-4 5-3 12 1 18h11c4-7 4-12 1-17 5-5 4-11 1-15 4-6 4-13 1-18ZM78 54c9 5 10 12 6 17 6 4 6 11 2 15 4 5 3 12-1 18H74c-4-7-4-12-1-17-5-5-4-11-1-15-4-6-4-13-1-18Z"
          fill="#241b1d"
        />
        <path d="M13 97h14M73 97h14" stroke="#ffb71b" strokeWidth="4" />
      </>
    ),
    clothes: shirt('#7a5cc0', '#a98be8'),
    top: (
      <>
        <path
          d="M24 48C20 24 34 11 50 11S80 24 76 48C74 38 66 29 50 20 34 29 26 38 24 48Z"
          fill="#241b1d"
        />
        {headset('#3a2f63', '#ff8ab0')}
        <path
          d="M66 14l1.800 4 4.300.4-3.200 2.900.9 4.200-3.800-2.200-3.800 2.200.9-4.200-3.200-2.900 4.300-.4Z"
          fill="#ffcf5a"
        />
      </>
    ),
  },
  // Ines, the optimist who checks twice: short hair to one side, and a loupe on her forehead.
  'portrait-15': {
    skin: '#e6b48a',
    hair: '#5b3a2c',
    head: HEADS.heart,
    brow: 3,
    nose: 'long',
    behind: (
      <path
        d="M23 46C18 20 34 9 52 9S84 22 78 46L77 58C70 62 66 58 66 54H34C32 60 28 62 23 58Z"
        fill="#5b3a2c"
      />
    ),
    clothes: shirt(
      '#f2c14e',
      '#fff6dd',
      <path d="M22 98h14v3H22ZM22 103h9v3H22Z" fill="#b5801a" />,
    ),
    top: (
      <>
        <path
          d="M25 47C19 22 36 9 54 10S80 26 75 46C74 36 70 29 61 25 53 33 38 36 29 34 26 38 26 42 25 47Z"
          fill="#5b3a2c"
        />
        <path d="M36 16C43 12 53 12 60 16" stroke="#86594a" strokeWidth="3" {...line} />
        <path d="M24 30C38 24 62 21 77 31" stroke={NAVY} strokeWidth="4" {...line} />
        <circle cx="64" cy="24" r="8" fill={NAVY} />
        <circle cx="64" cy="24" r="5.200" fill="#9be0c8" />
        <path d="M61.500 25l4-4" stroke="#fff" strokeWidth="2" {...line} />
      </>
    ),
  },
  // Dariush, the worrier of the hall: a turned-up collar, tidy waves and a tape measure.
  'portrait-16': {
    skin: '#b9794f',
    hair: '#17161b',
    head: HEADS.long,
    brow: 4.6,
    nose: 'long',
    clothes: (
      <>
        {overall('#c9d6e2', '#4f7a52')}
        <path d="M35 80L30 92 46 98 50 88ZM65 80L70 92 54 98 50 88Z" fill="#e9f0f6" />
      </>
    ),
    onSkin: (
      <path
        d="M29 50C28 72 36 85 50 85S72 72 71 50C70 60 67 64 61 64 55 59 45 59 39 64 33 64 30 60 29 50Z"
        fill="#17161b"
        fillOpacity=".55"
      />
    ),
    top: (
      <>
        <path
          d="M27 47C22 34 24 20 34 17 38 8 52 6 60 11 71 10 80 22 73 47 72 38 70 33 66 30 60 32 56 28 52 26 46 31 38 32 32 31 29 35 28 40 27 47Z"
          fill="#17161b"
        />
        <path
          d="M36 20c6-5 12-5 17-2M57 16c6 0 10 4 11 9"
          stroke="#3f3d4a"
          strokeWidth="2.600"
          {...line}
        />
        <g transform="rotate(8 78 98)">
          <rect x="70" y="91" width="15" height="14" rx="4" fill="#ffb71b" />
          <circle cx="77.500" cy="98" r="3.600" fill="#b5801a" />
        </g>
      </>
    ),
  },
  // Petra, the grumbler of the lab: a silver crop, large earrings and no time.
  'portrait-17': {
    skin: '#6f432b',
    hair: '#c9ced6',
    head: HEADS.oval,
    brow: 3.6,
    nose: 'wide',
    clothes: labCoat('#a8325a'),
    onSkin: (
      <>
        <path d="M34 60l3.500 2M66 60l-3.500 2" stroke="#4f2d1c" strokeWidth="1.800" {...line} />
        <path d="M25.500 57l4 8h-8ZM74.500 57l4 8h-8Z" fill="#ffb71b" />
      </>
    ),
    top: (
      <>
        <path
          d="M27 42C22 24 30 12 38 14 42 6 54 5 59 11 70 9 78 24 73 42 71 35 69 31 65 28 55 30 43 30 35 28 31 32 29 36 27 42Z"
          fill="#c9ced6"
        />
        <path
          d="M38 19c4-2 7-2 10 0M53 16c4-1 8 1 10 4"
          stroke="#fff"
          strokeWidth="2.400"
          {...line}
        />
      </>
    ),
    glasses: (
      <g stroke="#a8325a" strokeWidth="2.800" {...line}>
        <path
          d="M31 47h17c0 7-4 9.500-8.500 9.500S31 54 31 47ZM52 47h17c0 7-4 9.500-8.500 9.500S52 54 52 47Z"
          fill="#fff"
          fillOpacity=".14"
        />
        <path d="M48 47.500h4" />
      </g>
    ),
  },
  // Luca, the optimist of the lab: a quiff, a rolled napkin behind the ear, and sunburn.
  'portrait-18': {
    skin: '#f3c3a1',
    hair: '#c9702c',
    brows: '#8f4a18',
    head: HEADS.square,
    brow: 4,
    nose: 'round',
    clothes: labCoat('#3aa6a0'),
    onSkin: (
      <g fill="#e58a72" fillOpacity=".45">
        <circle cx="34" cy="60" r="5" />
        <circle cx="66" cy="60" r="5" />
      </g>
    ),
    top: (
      <>
        <path
          d="M25 46C22 36 23 28 28 24 22 8 44-2 62 2 78 5 80 15 74 22 77 28 77 37 75 46 74 38 72 33 69 29 58 30 42 30 32 27 28 31 27 38 25 46Z"
          fill="#c9702c"
        />
        <path
          d="M34 18C42 8 56 6 68 11M42 22C50 15 60 14 69 18"
          stroke="#eb9a55"
          strokeWidth="3"
          {...line}
        />
      </>
    ),
  },
  // Amina, the perfectionist of mission control: a wrapped scarf without a crease.
  'portrait-19': {
    skin: '#c48a60',
    hair: '#2a1d18',
    head: HEADS.oval,
    brow: 3,
    nose: 'sharp',
    behind: (
      <path
        d="M18 52C12 16 32 4 50 4S88 16 82 52C82 74 74 92 50 95 26 92 18 74 18 52Z"
        fill="#5d2f73"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#22314e" />
        <path d="M27 84C34 100 66 100 73 84L79 95C66 110 34 110 21 95Z" fill="#7b419a" />
        <path d="M30 93C40 102 60 102 70 93" stroke="#4a235e" strokeWidth="2" {...line} />
      </>
    ),
    top: (
      <>
        <path
          d="M26 58C20 22 34 7 50 7S80 22 74 58C75 38 68 25 50 25S25 38 26 58Z"
          fill="#7b419a"
        />
        <path
          d="M29 34C35 20 48 14 66 17M33 26C41 16 52 12 62 12"
          stroke="#4a235e"
          strokeWidth="2"
          {...line}
        />
        {headset('#16253d', '#ffcf5a')}
      </>
    ),
  },
  // Otis, the optimist of mission control: round curls and a radio from before he was born.
  'portrait-20': {
    skin: '#724932',
    hair: '#1a1414',
    head: HEADS.round,
    brow: 4,
    nose: 'wide',
    behind: (
      <path
        d="M20 48C8 46 9 30 17 27 14 14 28 6 35 8 42-1 58-1 65 8 73 5 86 14 83 27 91 30 92 46 80 48Z"
        fill="#1a1414"
      />
    ),
    clothes: jumper('#e4552b', '#ffcf5a'),
    top: (
      <>
        <path
          d="M25 45C20 28 32 13 50 13S80 28 75 45C73 37 70 33 65 31 61 34 56 33 52 30 48 34 42 34 38 31 32 33 27 37 25 45Z"
          fill="#1a1414"
        />
        {headset('#7a2f1a', '#43d692')}
        <path d="M80 42V14" stroke="#c9ced6" strokeWidth="2.400" {...line} />
        <circle cx="80" cy="12" r="3" fill="#d8432f" />
      </>
    ),
  },
};

const PEOPLE = new Map(Object.values(LEADERS).map(({ portrait, nature }) => [portrait, nature]));
export const natureOfPortrait = (portrait: string): Nature => PEOPLE.get(portrait) ?? 'optimist';
