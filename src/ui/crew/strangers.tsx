import {
  freckles,
  HEADS,
  jumper,
  labCoat,
  line,
  type Look,
  overall,
  roundGlasses,
  shirt,
  SHOULDERS,
} from './looks.tsx';
import { NEIGHBOUR_LOOKS } from './neighbours.tsx';

/** Who stands in the hall and wants a seat, drawn like the crew. The keys are those of `STRANGERS`. */
const ALL: Readonly<Record<string, Look>> = {
  // Flour, milk and a kerchief with dots.
  'cheese-maker': {
    nature: 'optimist',
    skin: '#f3c3a0',
    hair: '#7a3f22',
    head: HEADS.round,
    brow: 3,
    nose: 'round',
    clothes: (
      <>
        {overall('#f4e9d2', '#d8432f')}
        <path d="M36 97h28v15H36Z" fill="#fff" opacity=".85" />
      </>
    ),
    onSkin: (
      <g fill="#e8564a" opacity=".3">
        <ellipse cx="32" cy="60" rx="6" ry="4" />
        <ellipse cx="68" cy="60" rx="6" ry="4" />
      </g>
    ),
    top: (
      <>
        <path
          d="M26 44C26 34 34 28 50 28s24 6 24 16C66 36 58 34 50 34s-16 2-24 10Z"
          fill="#7a3f22"
        />
        <path d="M23 36C21 14 36 5 50 5s29 9 27 31C66 24 34 24 23 36Z" fill="#fbf8ef" />
        <path d="M74 30c9-3 14 2 12 7s-9 4-12 0c2 6 1 11-3 11s-4-8-1-13Z" fill="#e6ddc8" />
        <g fill="#2f86c9">
          <circle cx="36" cy="19" r="2.200" />
          <circle cx="50" cy="12" r="2.200" />
          <circle cx="63" cy="19" r="2.200" />
          <circle cx="44" cy="24" r="1.900" />
          <circle cx="57" cy="25" r="1.900" />
        </g>
      </>
    ),
  },
  // The one who was allowed to hold the glue.
  'school-club': {
    nature: 'daredevil',
    skin: '#a9714b',
    hair: '#241a18',
    head: HEADS.round,
    brow: 3,
    nose: 'small',
    clothes: (
      <>
        {jumper('#43a86f', '#ffcf5a')}
        <path d="M20 87l8-3 8 28H27ZM80 87l-8-3-8 28h9Z" fill="#d8432f" />
      </>
    ),
    onSkin: (
      <>
        <path d="M30 60c4-3 9-1 9 2s-3 2-4 5-5 1-5-2-3-3 0-5Z" fill="#fff" opacity=".9" />
        {freckles('#7a4a2c')}
      </>
    ),
    top: (
      <>
        <path
          d="M24 47C19 40 20 32 25 29 20 24 25 16 31 18 32 10 41 8 46 12 51 5 61 8 62 14 70 11 77 17 74 24 81 27 81 39 76 47 75 39 72 33 67 30 58 35 46 34 40 29 35 35 28 37 24 47Z"
          fill="#241a18"
        />
        <g transform="translate(66 16) rotate(28)">
          <path d="M-3-12h6v20h-6Z" fill="#ffb71b" />
          <path d="M-3-12h6l-3-7Z" fill="#f0d5a8" />
          <path d="M-3 8h6v4h-6Z" fill="#ef7d72" />
        </g>
      </>
    ),
  },
  // Four moves ahead, and a bow tie like the board.
  'chess-club': {
    nature: 'perfectionist',
    skin: '#e8bd9d',
    hair: '#8d8a88',
    head: HEADS.long,
    brow: 4.4,
    nose: 'long',
    clothes: (
      <>
        {shirt('#33425e', '#f4f7fb')}
        <path d="M50 95L34 86v18ZM50 95l16-9v18Z" fill="#fff" />
        <path d="M34 86l5 3v5h-5ZM39 94h5v5l-5 2ZM66 86l-5 3v5h5ZM61 94h-5v5l5 2Z" fill="#16181d" />
      </>
    ),
    onSkin: (
      <path
        d="M50 61C43 57 35 60 29 70c7 2 16 1 21-5 5 6 14 7 21 5-6-10-14-13-21-9Z"
        fill="#8d8a88"
      />
    ),
    top: (
      <>
        <path d="M28 46C24 42 24 34 28 30l4 12ZM72 46c4-4 4-12 0-16l-4 12Z" fill="#8d8a88" />
        <path d="M29 27C28 8 38 3 50 3s22 5 21 24Z" fill="#25262c" />
        <path d="M29 20C40 25 60 25 71 20v8H29Z" fill="#7a2230" />
        <path
          d="M17 27C28 24 72 24 83 27c4 1 3 6-1 6C66 31 34 31 18 33c-4 0-5-5-1-6Z"
          fill="#1b1c21"
        />
      </>
    ),
  },
  // Nikos knows every tree by its name.
  'olive-farmer': {
    nature: 'grumbler',
    skin: '#bb7f54',
    hair: '#23201f',
    head: HEADS.square,
    brow: 5.6,
    nose: 'wide',
    clothes: (
      <>
        {shirt('#6f8b3c', '#8da653')}
        <path d="M14 96l10-5 6 21H12Z" fill="#4d3524" opacity=".6" />
        <path d="M74 101q6-5 12-3-2 6-10 6Z" fill="#c9dc8a" />
        <ellipse cx="80" cy="107" rx="3.600" ry="4.600" fill="#39491c" />
      </>
    ),
    onSkin: (
      <path
        d="M50 60C41 55 31 60 25 73c10 2 20 0 25-7 5 7 15 9 25 7-6-13-16-18-25-13Z"
        fill="#23201f"
      />
    ),
    top: (
      <>
        <path d="M26 46C24 38 25 32 29 28l4 15ZM74 46c2-8 1-14-3-18l-4 15Z" fill="#23201f" />
        <path d="M24 30C20 12 40 6 56 7c14 1 24 9 22 23Z" fill="#7c6a50" />
        <path
          d="M22 29C34 22 68 22 82 30c5 3 3 8-3 7C64 32 40 31 25 35c-5 1-7-4-3-6Z"
          fill="#5f5039"
        />
        <path d="M36 12l5 13M52 8v14M67 12l-5 12" stroke="#5f5039" strokeWidth="1.700" {...line} />
      </>
    ),
  },
  // 41 306 waves so far. Do not talk to her now.
  'tide-watchers': {
    nature: 'dreamer',
    skin: '#f4cdb0',
    hair: '#d3812f',
    head: HEADS.oval,
    brow: 3,
    nose: 'small',
    behind: <path d="M23 38C14 54 14 74 19 88h16V44H66v44h15c5-14 5-34-4-50Z" fill="#d3812f" />,
    clothes: (
      <>
        <path d={SHOULDERS} fill="#f2b51d" />
        <path d="M38 82L50 96 62 82 68 86 52 112H48L32 86Z" fill="#c98d0c" />
        <path
          d="M36 84C32 94 34 100 38 103M64 84c4 10 2 16-2 19"
          stroke="#16181d"
          strokeWidth="2.600"
          {...line}
        />
        <path d="M34 100h13v12H34ZM53 100h13v12H53ZM46 103h8v5h-8Z" fill="#25303f" />
        <path d="M36 99h9v4h-9ZM55 99h9v4h-9Z" fill="#5cc0ff" />
      </>
    ),
    onSkin: freckles('#c9763f'),
    top: (
      <>
        <path d="M24 38C21 13 36 6 50 6s29 7 26 32C64 28 36 28 24 38Z" fill="#2f86c9" />
        <path
          d="M23 33q4.500-6 9 0t9 0 9 0 9 0 9 0 9 0"
          stroke="#fff"
          strokeWidth="3.400"
          {...line}
        />
        <circle cx="50" cy="5" r="6" fill="#fff" />
      </>
    ),
  },
  // The older brother. The younger one is still tuning the accordion.
  'radio-pirates': {
    nature: 'daredevil',
    skin: '#d99e76',
    hair: '#3a2320',
    head: HEADS.square,
    brow: 4.4,
    nose: 'sharp',
    behind: (
      <path d="M22 36C15 54 16 70 21 80l10 2 2-34h34l2 34 10-2c5-10 6-26-1-44Z" fill="#3a2320" />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#f4f7fb" />
        <path
          d="M9 96C30 89 70 89 91 96l2 6C70 95 30 95 7 102ZM5 108C30 101 70 101 95 108v4H5Z"
          fill="#26407a"
        />
        <path d="M36 80C40 91 60 91 64 80l6 7-20 14-20-14Z" fill="#d8432f" />
      </>
    ),
    onSkin: (
      <>
        <path
          d="M28 58C29 76 38 86 50 86s21-10 22-28c-5 5-9 4-12 3-6-3-14-3-20 0-3 1-7 2-12-3Zm15 6h14c-1 8-13 8-14 0Z"
          fill="#3a2320"
          fillRule="evenodd"
        />
        <circle cx="25" cy="62" r="3.600" fill="none" stroke="#ffcf5a" strokeWidth="2.200" />
      </>
    ),
    top: (
      <>
        <path
          d="M26 45C24 34 30 26 50 26s26 8 24 19c-7-9-15-12-24-12s-17 3-24 12Z"
          fill="#3a2320"
        />
        <path d="M18 28C22 12 34 8 50 4c16 4 28 8 32 24-20-6-44-6-64 0Z" fill="#1c2a4a" />
        <path d="M18 28c20-7 44-7 64 0l-1 5c-20-6-42-6-62 0Z" fill="#ffcf5a" />
        {/* No skull. An aerial. */}
        <path
          d="M50 24V12M44 11q6-6 12 0M40 8q10-9 20 0"
          stroke="#fff"
          strokeWidth="2.400"
          {...line}
        />
      </>
    ),
  },
  // It is three in the morning for him, always.
  'night-bakers': {
    nature: 'miser',
    skin: '#6d4530',
    hair: '#1c1514',
    head: HEADS.round,
    brow: 3.4,
    nose: 'wide',
    clothes: (
      <>
        {shirt('#fbf8ef', '#dfe6ee')}
        <path d="M34 84l16 14 16-14 3 5-19 17-19-17Z" fill="#e0672c" />
        <circle cx="42" cy="107" r="2.200" fill="#8f9bab" />
        <circle cx="58" cy="107" r="2.200" fill="#8f9bab" />
      </>
    ),
    onSkin: (
      <>
        <path d="M61 60c4-4 11-3 10 1s-4 2-5 5-7-1-5-6Z" fill="#fff" opacity=".8" />
        <path
          d="M33 57q7 4 14 0M53 57q7 4 14 0"
          stroke="#000"
          strokeOpacity=".28"
          strokeWidth="1.800"
          {...line}
        />
      </>
    ),
    top: (
      <>
        <path
          d="M26 44c0-6 2-11 6-14h36c4 3 6 8 6 14-4-6-8-8-12-9H38c-4 1-8 3-12 9Z"
          fill="#1c1514"
        />
        <path
          d="M29 33V21C18 19 18 3 31 3 35-5 47-5 50 0c4-5 16-5 19 3 13 0 13 16 2 18v12c-12-4-30-4-42 0Z"
          fill="#fff"
        />
        <path d="M29 33v-7c12-4 30-4 42 0v7c-12-4-30-4-42 0Z" fill="#dfe6ee" />
        <path d="M41 6v14M59 6v14" stroke="#dfe6ee" strokeWidth="2.200" {...line} />
      </>
    ),
  },
  // Somebody has already been found.
  'lost-dogs': {
    nature: 'optimist',
    skin: '#f0c7a6',
    hair: '#5b3322',
    head: HEADS.heart,
    brow: 2.8,
    nose: 'small',
    behind: (
      <>
        <path d="M22 36C14 48 16 62 24 70h40V34Z" fill="#5b3322" />
        <path
          d="M66 24c-7 6-7 20-3 26 5-2 6-14 8-22ZM97 26c6 7 5 20 0 25-5-3-5-14-6-22Z"
          fill="#7a4a28"
        />
        <path
          d="M65 40C64 22 74 18 82 18s17 5 16 22c0 14-5 24-16 26-11-2-17-12-17-26Z"
          fill="#c98b4b"
        />
        <path d="M74 48c2-5 14-5 16 0 2 9-3 15-8 15s-10-6-8-15Z" fill="#f4e4cc" />
        <path d="M77 46h10c0 5-3 7-5 7s-5-2-5-7Z" fill="#1d1a1c" />
        <circle cx="75" cy="37" r="2.900" fill="#1d1a1c" />
        <circle cx="90" cy="37" r="2.900" fill="#1d1a1c" />
        <path d="M80 58h6v6c0 4-6 4-6 0Z" fill="#ef7d72" />
      </>
    ),
    clothes: (
      <>
        {jumper('#c8506a', '#e98aa0')}
        <path d="M18 92C30 108 46 112 58 112" stroke="#f4f7fb" strokeWidth="3" {...line} />
        <circle cx="18" cy="93" r="4" fill="#ffcf5a" />
      </>
    ),
    top: (
      <>
        <path
          d="M26 47C20 24 34 12 50 12s30 12 24 35c-1-10-6-16-14-19-6 7-20 9-29 6-3 4-4 8-5 13Z"
          fill="#5b3322"
        />
        <path d="M28 27c10-7 34-8 45 1" stroke="#43d692" strokeWidth="4.500" {...line} />
      </>
    ),
  },
  // Always on holiday. That is the job.
  'postcard-company': {
    nature: 'optimist',
    skin: '#c9885d',
    hair: '#2a1c18',
    head: HEADS.oval,
    brow: 3,
    nose: 'long',
    clothes: (
      <>
        {shirt(
          '#ff8a5c',
          '#ffd08a',
          <g fill="#fff3da">
            <path d="M18 98l3 5 6-1-4 4 3 5-6-2-4 4v-6l-5-3 5-1Z" />
            <path d="M82 96l3 5 6-1-4 4 3 5-6-2-4 4v-6l-5-3 5-1Z" />
          </g>,
        )}
        <path d="M37 84L44 102M63 84L56 102" stroke="#16253d" strokeWidth="2.600" {...line} />
        <path d="M38 99h24v13H38Z" fill="#16253d" />
        <circle cx="50" cy="106" r="5" fill="#7fd0f5" stroke="#dfe6ee" strokeWidth="1.800" />
      </>
    ),
    glasses: (
      <>
        <path d="M29 43h19v6c0 8-17 9-19 0ZM52 43h19c-1 15-19 14-19 6Z" fill="#14202f" />
        <path d="M28 44h44" stroke="#14202f" strokeWidth="3" {...line} />
        <path d="M33 47l5-3M56 47l5-3" stroke="#7fd0f5" strokeWidth="2.400" {...line} />
      </>
    ),
    top: (
      <>
        <path
          d="M27 44c-1-8 2-14 7-17h32c5 3 8 9 7 17-3-6-6-9-10-10H37c-4 1-7 4-10 10Z"
          fill="#2a1c18"
        />
        <path d="M30 27C30 10 40 6 50 6s20 4 20 21Z" fill="#fbf1d8" />
        <path d="M30 20c12 4 28 4 40 0v8H30Z" fill="#2aa198" />
        <path d="M12 29c20-6 56-6 76 0 3 2 1 6-3 5-20-5-50-5-70 0-4 1-6-3-3-5Z" fill="#ecdcb4" />
      </>
    ),
  },
  // She only wanted a scarf. Now she has knitted one for the satellite.
  grandmother: {
    nature: 'perfectionist',
    skin: '#f0cdb6',
    hair: '#f1f1f4',
    brows: '#b9b4c0',
    head: HEADS.round,
    brow: 2.6,
    nose: 'round',
    behind: (
      <>
        <circle cx="50" cy="9" r="12" fill="#dcdbe3" />
        <path d="M36 2L66 16" stroke="#d8432f" strokeWidth="3" {...line} />
        <circle cx="35" cy="1.500" r="3.400" fill="#d8432f" />
      </>
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#7a4d8c" />
        <path
          d="M6 104C16 88 34 82 40 80l10 20 10-20c6 2 24 8 34 24l-8 8-36-6-36 6Z"
          fill="#d8432f"
        />
        <path
          d="M14 100q5-5 9 0t9-2 8 1M86 100q-5-5-9 0t-9-2-8 1"
          stroke="#f4e7cf"
          strokeWidth="2.800"
          {...line}
        />
        <circle cx="50" cy="101" r="4.500" fill="#ffcf5a" />
      </>
    ),
    onSkin: (
      <>
        <path
          d="M31 57l-3 2M69 57l3 2M40 76q10 4 20 0"
          stroke="#c9957c"
          strokeWidth="1.600"
          {...line}
        />
        <g fill="#e8564a" opacity=".25">
          <ellipse cx="32" cy="62" rx="5" ry="3.600" />
          <ellipse cx="68" cy="62" rx="5" ry="3.600" />
        </g>
      </>
    ),
    glasses: roundGlasses('#c79a3a', 9),
    top: (
      <path
        d="M24 48C18 26 33 14 50 14s32 12 26 34c-2-9-7-16-13-18-3 5-9 5-13 1-4 4-10 4-13-1-6 2-11 9-13 18Z"
        fill="#f1f1f4"
      />
    ),
  },
  // Everything about her can be measured, except the soup.
  'professor-lind': {
    nature: 'grumbler',
    skin: '#f3d3bd',
    hair: '#9aa3b2',
    brows: '#6f7888',
    head: HEADS.long,
    brow: 3,
    nose: 'sharp',
    behind: <path d="M23 34C17 48 18 62 22 70h56c4-8 5-22-1-36Z" fill="#8791a2" />,
    clothes: (
      <>
        {labCoat('#2f7a86')}
        <path d="M43 86h14l-3 5 3 14-7 7-7-7 3-14Z" fill="#24508c" />
      </>
    ),
    glasses: (
      <g stroke="#24508c" strokeWidth="3" {...line}>
        <path d="M30 43h18l-2 10H34ZM52 43h18l-4 10H54Z" fill="#fff" fillOpacity=".14" />
        <path d="M48 45h4" />
      </g>
    ),
    top: (
      <path
        d="M25 60C18 30 30 12 52 12c20 0 31 18 23 48-1-14-4-22-8-27-12-1-24-5-30-10-4 8-10 18-12 37Z"
        fill="#9aa3b2"
      />
    ),
  },
  // Everything about him is a little better.
  'professor-moreau': {
    nature: 'dreamer',
    skin: '#e3ae88',
    hair: '#4a3c36',
    head: HEADS.oval,
    brow: 4,
    nose: 'long',
    clothes: (
      <>
        {labCoat('#7a2230')}
        <path d="M37 76h26v11c-6 5-20 5-26 0Z" fill="#7a2230" />
      </>
    ),
    onSkin: (
      <>
        <path d="M42 63c2-4 14-4 16 0-5 2-11 2-16 0ZM43 75h14l-7 17Z" fill="#4a3c36" />
        <path d="M66 55c6 12 6 24 2 34" stroke="#ffcf5a" strokeWidth="1.500" {...line} />
      </>
    ),
    glasses: (
      <circle
        cx="59.500"
        cy="49"
        r="9.500"
        fill="#fff"
        fillOpacity=".18"
        stroke="#ffcf5a"
        strokeWidth="2.800"
      />
    ),
    top: (
      <path
        d="M27 48C16 44 17 26 27 25c-5-9 6-18 14-12 5-8 18-7 20 1 11-4 18 6 13 13 9 3 8 18-1 21-1-9-4-14-9-17-10 1-20 1-28-2-6 4-8 10-9 19Z"
        fill="#4a3c36"
      />
    ),
  },
  // He has read what is printed small.
  'insurance-man': {
    nature: 'miser',
    skin: '#ecc6aa',
    hair: '#17181d',
    head: HEADS.long,
    brow: 3.4,
    nose: 'long',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#3a3f4b" />
        <path d="M37 82L50 112 63 82Z" fill="#f4f7fb" />
        <path d="M46 88h8l-2 5 3 19H45l3-19Z" fill="#9c2f3f" />
        <path
          d="M37 81L25 87l8 14-3 2 17 9h3L38 86ZM63 81l12 6-8 14 3 2-17 9h-3l12-26Z"
          fill="#2a2e38"
        />
        <path d="M74 98h12v4H74Z" fill="#fff" />
      </>
    ),
    glasses: (
      <g stroke="#17181d" strokeWidth="2.800" {...line}>
        <rect x="30.500" y="43" width="17.500" height="12" rx="2" fill="#fff" fillOpacity=".16" />
        <rect x="52" y="43" width="17.500" height="12" rx="2" fill="#fff" fillOpacity=".16" />
        <path d="M48 46.500h4" />
      </g>
    ),
    top: (
      <>
        <path
          d="M28 46C24 26 32 14 50 13c19 1 26 13 22 33-1-9-3-15-6-19-13 2-24-1-30-6-5 6-7 14-8 25Z"
          fill="#17181d"
        />
        <path d="M37 20c9 5 19 7 29 5" stroke="#454955" strokeWidth="2" {...line} />
      </>
    ),
  },
};

const { beekeeper } = NEIGHBOUR_LOOKS;
export const STRANGER_LOOKS: Readonly<Record<string, Look>> = {
  ...ALL,
  // She is one of the neighbours.
  ...(beekeeper && { beekeepers: beekeeper }),
};
