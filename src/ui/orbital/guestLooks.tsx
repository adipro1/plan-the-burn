import type { GuestKey } from '../../data/company/orbital.ts';
import { Face, type Mood } from '../agency/Face.tsx';
import {
  HEADS,
  type Look,
  SHOULDERS,
  freckles,
  jumper,
  line,
  roundGlasses,
  shirt,
} from '../crew/looks.tsx';

/** The rich and difficult people who want a week above, drawn like the crew. */
const LOOKS: Readonly<Record<GuestKey, Look>> = {
  // Hair like a tower, earrings like chandeliers, and a feather that has seen Milan.
  opera: {
    nature: 'dreamer',
    skin: '#f2c6a6',
    hair: '#8e2f1c',
    head: HEADS.round,
    brow: 2.6,
    nose: 'small',
    behind: (
      <>
        <path d="M22 50C12 30 22-8 50-8S88 30 78 50Z" fill="#74230f" />
        <path d="M72 8c10-16 20-14 22-4-4 10-12 16-20 18Z" fill="#5cc0ff" />
        <path d="M74 20C80 12 86 6 92 3" stroke="#fff" strokeWidth="1.500" {...line} />
      </>
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#6d2a63" />
        <path d="M34 82C38 98 62 98 66 82l8 5C68 108 32 108 26 87Z" fill="#e8b64a" />
        <circle cx="50" cy="101" r="4.500" fill="#d8432f" />
      </>
    ),
    onSkin: (
      <>
        <path d="M70 54h7v3h-7Z" fill="#74230f" opacity="0" />
        <circle cx="64" cy="66" r="1.500" fill="#3a1a14" />
        <path d="M43 65q7-3 14 0-7 8-14 0Z" fill="#c8202f" />
      </>
    ),
    top: (
      <>
        <path
          d="M25 46C20 20 34-6 50-6S80 20 75 46C74 34 68 24 50 24S26 34 25 46Z"
          fill="#8e2f1c"
        />
        <path
          d="M36 18C40 6 48 0 56 2M58 20c2-8 6-12 10-12"
          stroke="#c4553a"
          strokeWidth="3"
          {...line}
        />
        <path d="M23 60l3 9-3 7-3-7ZM77 60l3 9-3 7-3-7Z" fill="#ffcf5a" />
      </>
    ),
  },
  // One button in five, and one of them is always loose.
  buttons: {
    nature: 'worrier',
    skin: '#f0bf98',
    hair: '#cfc9c0',
    brows: '#a9a299',
    head: HEADS.oval,
    brow: 4,
    nose: 'round',
    clothes: (
      <>
        {shirt('#3d6b4c', '#f4f7fb')}
        <path d="M36 84L50 112 64 84 72 88 62 112H38L28 88Z" fill="#2c5138" />
        {[92, 100, 108].map((y) => (
          <circle key={y} cx="50" cy={y} r="3.200" fill="#f0d9a0" stroke="#8a6a2a" />
        ))}
        <path d="M42 86l8 4 8-4v8l-8-4-8 4Z" fill="#d8432f" />
      </>
    ),
    onSkin: (
      <path d="M50 61c-6-3-14-1-18 5 6 5 14 4 18-1 4 5 12 6 18 1-4-6-12-8-18-5Z" fill="#cfc9c0" />
    ),
    top: (
      <path
        d="M26 46C21 42 22 32 27 30l2 12ZM74 46c5-4 4-14-1-16l-2 12ZM32 22q8-6 16-5"
        fill="#cfc9c0"
        stroke="#cfc9c0"
        strokeWidth="1.500"
      />
    ),
    glasses: (
      <g stroke="#e8b64a" strokeWidth="2.200" {...line}>
        <circle cx="59.500" cy="49" r="8.500" fill="#fff" fillOpacity=".18" />
        <path d="M67 53c4 8 3 18-1 28" />
      </g>
    ),
  },
  // Black, and a napkin of cloth.
  critic: {
    nature: 'grumbler',
    skin: '#e9c5a8',
    hair: '#23201f',
    head: HEADS.long,
    brow: 5,
    nose: 'sharp',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#2b2d35" />
        <path d="M37 80h26v9H37Z" fill="#1c1d23" />
        <path d="M34 88L50 116 66 88 50 94Z" fill="#fbfaf5" />
        <path d="M43 98l7 12 7-12" stroke="#d9d4c6" strokeWidth="1.500" {...line} />
      </>
    ),
    onSkin: <path d="M45 76h10l-5 9Z" fill="#23201f" />,
    top: (
      <path
        d="M28 44C25 20 36 12 52 12 68 12 76 22 72 44 71 34 69 28 66 25 54 30 40 28 34 22 31 28 29 34 28 44Z"
        fill="#23201f"
      />
    ),
    glasses: (
      <g stroke="#15161a" strokeWidth="3.600" {...line}>
        <path d="M31 43h17v9q-8 6-17 0ZM52 43h17v9q-8 6-17 0Z" fill="#fff" fillOpacity=".1" />
        <path d="M48 45h4" />
      </g>
    ),
  },
  // Three records and a collarbone that is nearly healed.
  lifts: {
    nature: 'daredevil',
    skin: '#d79c70',
    hair: '#e3b657',
    brows: '#a87b2a',
    head: HEADS.heart,
    brow: 3.4,
    nose: 'small',
    behind: (
      <path d="M22 40C14 60 16 86 24 100H36L30 50ZM78 40c8 20 6 46-2 60H64l6-50Z" fill="#cc9c3c" />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#c8352a" />
        <path d="M46 84h8v28h-8Z" fill="#f4f7fb" />
        <path d="M50 84v28" stroke="#16253d" strokeWidth="1.500" />
        <path d="M14 96l72 10v5L12 101Z" fill="#dfe7ef" />
      </>
    ),
    onSkin: (
      <>
        <path d="M61 58l10 4-1.500 4-10-4Z" fill="#f7e6cc" />
        {freckles('#a96a3c')}
      </>
    ),
    top: (
      <>
        <path
          d="M25 46C21 24 34 12 50 12S79 24 75 46C72 36 66 29 58 25 50 34 34 36 25 46Z"
          fill="#e3b657"
        />
        <path d="M24 34C36 24 64 24 76 34v-7C64 16 36 16 24 27Z" fill="#16253d" />
        <circle cx="40" cy="25" r="7.500" fill="#ffb71b" />
        <circle cx="60" cy="25" r="7.500" fill="#ffb71b" />
        <path d="M36 27l6-6M56 27l6-6" stroke="#fff" strokeWidth="2" {...line} />
      </>
    ),
  },
  // Looks like his own best product.
  gnomes: {
    nature: 'optimist',
    skin: '#f3c3a0',
    hair: '#f2f0ea',
    head: HEADS.round,
    brow: 5,
    nose: 'round',
    clothes: (
      <>
        {jumper('#5b7a3a', '#f0d9a0')}
        <circle cx="50" cy="106" r="3" fill="#d8432f" />
      </>
    ),
    onSkin: (
      <>
        <g fill="#e8564a" opacity=".4">
          <circle cx="31" cy="59" r="5" />
          <circle cx="69" cy="59" r="5" />
        </g>
        <path
          d="M50 61C40 56 28 58 23 62 22 84 34 104 50 106 66 104 78 84 77 62 72 58 60 56 50 61Z"
          fill="#f2f0ea"
        />
      </>
    ),
    top: (
      <>
        <path d="M22 38C28 14 44-6 62-10 60 6 70 22 78 38Z" fill="#d8432f" />
        <path d="M22 38C34 28 66 28 78 38l1 6C64 34 36 34 21 44Z" fill="#a82f20" />
      </>
    ),
  },
  // A nose worth 30 M.
  perfume: {
    nature: 'perfectionist',
    skin: '#f6d5bd',
    hair: '#141217',
    head: HEADS.heart,
    brow: 2.4,
    nose: 'long',
    behind: <path d="M22 40C18 56 20 72 24 76H76c4-4 6-20 2-36Z" fill="#141217" />,
    clothes: (
      <>
        <path d={SHOULDERS} fill="#e58aa6" />
        <path d="M36 82L50 100 64 82l6 4-14 26H44L30 86Z" fill="#fbe6ec" />
        <path d="M74 98h9v11h-9ZM76.500 94h4v4h-4Z" fill="#8fd8ff" />
      </>
    ),
    onSkin: <path d="M45 67q5-2.500 10 0-5 5-10 0Z" fill="#c23b52" />,
    top: (
      <path d="M22 52C18 24 32 11 50 11S82 24 78 52l-6-2V38C60 41 40 41 28 38V50Z" fill="#141217" />
    ),
  },
  // The hat has won more than he has.
  gambler: {
    nature: 'daredevil',
    skin: '#c98d62',
    hair: '#5d5854',
    head: HEADS.square,
    brow: 5,
    nose: 'wide',
    clothes: (
      <>
        {shirt('#7a4a2a', '#f4f7fb')}
        <path d="M50 93l-4 6 4 13 4-13Z" fill="#1c1d23" />
        <circle cx="50" cy="92" r="4.500" fill="#ffcf5a" />
        <path d="M76 98l8 2-3 10-8-2Z" fill="#fff" />
        <circle cx="78.500" cy="104" r="2" fill="#d8432f" />
      </>
    ),
    onSkin: (
      <path
        d="M50 60C43 57 33 60 29 70c2 4 5 5 7 4-1-6 6-8 14-6 8-2 15 0 14 6 2 1 5 0 7-4-4-10-14-13-21-10Z"
        fill="#5d5854"
      />
    ),
    top: (
      <>
        <path d="M27 30C25 10 36 0 50 4c14-4 25 6 23 26Z" fill="#f0e2c0" />
        <path d="M27 24C40 29 60 29 73 24v7H27Z" fill="#a82f20" />
        <path
          d="M8 26C22 36 78 36 92 26c3 6-6 12-16 13C60 41 40 41 24 39 14 38 5 32 8 26Z"
          fill="#e0cf9f"
        />
      </>
    ),
  },
  // Third generation, and dry since 1931.
  raincoats: {
    nature: 'perfectionist',
    skin: '#f0cdb4',
    hair: '#e6e8ec',
    brows: '#a5abb5',
    head: HEADS.oval,
    brow: 3,
    nose: 'sharp',
    behind: <path d="M14 58C8 20 28-4 50-4S92 20 86 58L82 92H18Z" fill="#e0a800" />,
    clothes: (
      <>
        <path d={SHOULDERS} fill="#ffc21f" />
        <path d="M36 82L50 100 64 82l8 6-16 24H44L28 88Z" fill="#e0a800" />
        <circle cx="50" cy="106" r="2.500" fill="#16253d" />
      </>
    ),
    onSkin: (
      <path
        d="M31 56l-3-1M31 59l-3 1M69 56l3-1M69 59l3 1M38 65q-2 4 0 7M62 65q2 4 0 7"
        stroke="#c39c82"
        strokeWidth="1.500"
        {...line}
      />
    ),
    top: (
      <>
        <path
          d="M27 42C26 24 36 17 50 17s24 7 23 25C66 28 56 27 50 27S34 28 27 42Z"
          fill="#e6e8ec"
        />
        <path
          d="M17 62C12 22 30 2 50 2s38 20 33 60l-8-2C80 32 68 14 50 14S20 32 25 60Z"
          fill="#ffc21f"
        />
      </>
    ),
    glasses: roundGlasses('#2f6fb3', 8),
  },
};

export function GuestFace({
  guest,
  mood = 'calm',
  facing = 0,
}: {
  guest: GuestKey;
  mood?: Mood;
  facing?: -1 | 0 | 1;
}) {
  return <Face portrait={guest} look={LOOKS[guest]} mood={mood} facing={facing} />;
}
