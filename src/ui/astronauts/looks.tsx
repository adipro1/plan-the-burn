import type { ReactNode } from 'react';
import { ASTRONAUTS } from '../../data/company/astronauts.ts';
import { Face, type Mood } from '../agency/Face.tsx';
import {
  freckles,
  HEADS,
  jumper,
  line,
  type Look,
  roundGlasses,
  shirt,
  SHOULDERS,
} from '../crew/looks.tsx';

/** The fourteen, drawn like the crew: the silhouette first, then what their work has done to them. */
const DRAWN: Readonly<Record<string, Look>> = {
  // The ferry captain: a cap that has seen salt, short grey-streaked hair, a thick roll neck.
  ines: {
    skin: '#d9a075',
    hair: '#3b2a26',
    head: HEADS.square,
    brow: 4.2,
    nose: 'sharp',
    behind: <path d="M22 42C18 62 24 70 30 70H70C76 70 82 62 78 42Z" fill="#3b2a26" />,
    clothes: (
      <>
        <path d={SHOULDERS} fill="#24406b" />
        <path d="M35 74H65V92C58 98 42 98 35 92Z" fill="#2f5286" />
        <path d="M41 76v18M47 76v20M53 76v20M59 76v18" stroke="#24406b" strokeWidth="1.800" />
        <path d="M14 98l12-3M86 98l-12-3" stroke="#ffcf5a" strokeWidth="3" {...line} />
      </>
    ),
    onSkin: (
      <path d="M31 57l4 1.500M69 57l-4 1.500" stroke="#a96f4a" strokeWidth="1.700" {...line} />
    ),
    top: (
      <>
        <path d="M27 36C24 44 25 50 28 53L31 40ZM73 36C76 44 75 50 72 53L69 40Z" fill="#3b2a26" />
        <path d="M20 27C16 8 34 2 50 2S84 8 80 27Z" fill="#f4f7fb" />
        <path d="M20 26h60v9C64 30 36 30 20 35Z" fill="#16253d" />
        <path d="M24 34C36 29 64 29 76 34 70 41 30 41 24 34Z" fill="#0c1626" />
        <path
          d="M50 12v11M45 18c0 6 10 6 10 0M47 14h6"
          stroke="#ffb71b"
          strokeWidth="2.200"
          {...line}
        />
      </>
    ),
  },
  // The tram driver: a side parting that has held since 1994, big ears, a tie with a clip.
  bogdan: {
    skin: '#efc09b',
    hair: '#a9a39c',
    brows: '#8b847c',
    head: HEADS.long,
    brow: 5,
    nose: 'round',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#6f2f33" />
        <path d="M38 82L50 97 62 82Z" fill="#f4f7fb" />
        <path d="M46 88h8l2 24H44Z" fill="#1f3352" />
        <path d="M43 100h13" stroke="#ffcf5a" strokeWidth="2.400" />
        <path d="M37 82L27 88 40 108 48 98ZM63 82L73 88 60 108 52 98Z" fill="#88393e" />
        <circle cx="80" cy="99" r="6" fill="#f4f7fb" />
        <path d="M77.500 96.500h5l-3 6" stroke="#6f2f33" strokeWidth="1.800" {...line} />
      </>
    ),
    onSkin: (
      <>
        <ellipse cx="22.500" cy="52" rx="5" ry="9" fill="#efc09b" />
        <ellipse cx="77.500" cy="52" rx="5" ry="9" fill="#efc09b" />
        <path d="M33 63q3 4 3 8M67 63q-3 4-3 8" stroke="#bf8a66" strokeWidth="1.700" {...line} />
      </>
    ),
    top: (
      <>
        <path
          d="M28 46C23 30 27 15 42 13 60 9 75 17 74 32 74 38 73 42 72 46 71 38 69 33 66 30 56 32 44 28 37 21 35 28 30 34 28 46Z"
          fill="#a9a39c"
        />
        <path d="M40 17C50 24 60 26 69 25" stroke="#c9c4bd" strokeWidth="2.200" {...line} />
      </>
    ),
  },
  // The medicine pilot: short twists, a yellow scarf in the wind, sunglasses pushed up.
  wanjiru: {
    skin: '#6b4129',
    hair: '#17100e',
    head: HEADS.heart,
    brow: 3.4,
    nose: 'small',
    behind: (
      <path
        d="M20 40C8 34 14 22 22 22 18 10 32 4 38 9 44-1 58-1 62 8 72 3 84 11 79 22 88 24 91 36 80 41Z"
        fill="#17100e"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#7a5a36" />
        <path d="M36 82L26 88 38 112H50V98ZM64 82L74 88 62 112H50V98Z" fill="#94703f" />
        <path d="M33 78C40 92 60 92 67 78l4 9C62 102 38 102 29 87Z" fill="#ffc531" />
        <path d="M64 90c10 0 20 3 26 11l-9 1c-6 1-13-2-19-6Z" fill="#e5a50f" />
      </>
    ),
    top: (
      <>
        <path
          d="M25 45C22 29 30 19 38 21 40 15 47 15 50 19 54 14 61 15 63 20 71 19 78 29 75 45 73 36 69 31 63 30 58 33 54 32 50 29 45 33 40 32 37 30 31 32 27 37 25 45Z"
          fill="#17100e"
        />
        <g transform="translate(0 15)">
          <path d="M27 8C40 2 60 2 73 8" stroke="#ffcf5a" strokeWidth="2.600" {...line} />
          <path d="M30 6h17l-2 9c-3 4-11 4-13 0ZM53 6h17l-2 9c-2 4-10 4-13 0Z" fill="#2c3e57" />
          <path d="M34 9l5-1M57 9l5-1" stroke="#9fc6ea" strokeWidth="2" {...line} />
        </g>
      </>
    ),
  },
  // The dentist: a tidy blond wave, the green coat, the mask under the chin.
  emil: {
    skin: '#f3c9a9',
    hair: '#d9b06a',
    brows: '#a87f3c',
    head: HEADS.oval,
    brow: 3,
    nose: 'long',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#8fd3c1" />
        <path d="M37 82L50 100 63 82 68 86 53 112H47L32 86Z" fill="#6cb7a5" />
        <path d="M72 100h12v9H72Z" fill="#6cb7a5" />
        <path d="M76 104V94l3-3M81 104v-9" stroke="#eef3f8" strokeWidth="2" {...line} />
      </>
    ),
    onSkin: (
      <>
        <path d="M32 73C40 80 60 80 68 73L66 87C58 95 42 95 34 87Z" fill="#eef6fb" />
        <path d="M35 80C44 85 56 85 65 80" stroke="#c4d6e4" strokeWidth="1.800" {...line} />
      </>
    ),
    glasses: roundGlasses('#8a9bb0', 8.5),
    top: (
      <path
        d="M27 47C22 30 27 16 41 13 50 5 74 8 76 24 77 34 75 41 73 47 73 38 70 33 66 30 54 34 40 31 35 24 32 30 28 37 27 47Z"
        fill="#d9b06a"
      />
    ),
  },
  // The mountain rescuer: a scratched helmet with a lamp, cheeks burnt by the high sun, a rope.
  soledad: {
    skin: '#a9683f',
    hair: '#1b1413',
    head: HEADS.round,
    brow: 3.4,
    nose: 'wide',
    behind: (
      <path
        d="M22 44C18 70 14 84 20 98H33C28 84 32 72 32 60H68C68 72 72 84 67 98H80C86 84 82 70 78 44Z"
        fill="#1b1413"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#d8432f" />
        <path d="M34 80H66V92C58 97 42 97 34 92Z" fill="#a92f20" />
        <path d="M18 88C34 98 58 108 74 112" stroke="#ffcf5a" strokeWidth="6" {...line} />
        <path
          d="M22 92l4-4M34 99l4-4M47 105l4-4M60 110l3-4"
          stroke="#3a7bbf"
          strokeWidth="2.200"
          {...line}
        />
      </>
    ),
    onSkin: (
      <g fill="#d1532f" opacity=".5">
        <ellipse cx="32" cy="59" rx="6" ry="4.200" />
        <ellipse cx="68" cy="59" rx="6" ry="4.200" />
      </g>
    ),
    top: (
      <>
        <path
          d="M24 38C22 26 27 20 32 18H68C73 20 78 26 76 38 70 31 64 29 60 28H40C34 29 29 32 24 38Z"
          fill="#1b1413"
        />
        <path d="M22 27C20 8 35 3 50 3S80 8 78 27C64 31 36 31 22 27Z" fill="#f0a63a" />
        <path
          d="M60 4.200C73 6 80 13 78 27 74 28.200 70 29 66 29.500 69 19 67 10 60 4.200Z"
          fill="#cf8420"
        />
        <path d="M34 9l-3 9M45 6v11M56 6l1 11" stroke="#8f5510" strokeWidth="3.200" {...line} />
        <path d="M21 25C36 30 64 30 79 25l.4 5C64 35 36 35 20.600 30Z" fill="#24303f" />
        <rect x="42" y="21" width="16" height="13" rx="4" fill="#24303f" />
        <circle cx="50" cy="27.500" r="4.600" fill="#fff3c4" />
        <path d="M25 33l3 30M75 33l-3 30" stroke="#24303f" strokeWidth="2" {...line} />
      </>
    ),
  },
  // The piano tuner: grey temples, a waistcoat, a tuning fork in the pocket.
  kenji: {
    skin: '#ecc096',
    hair: '#2a2a30',
    head: HEADS.long,
    brow: 2.8,
    nose: 'small',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#e9e4d6" />
        <path d="M34 84L50 112 66 84 80 90 84 112H16L20 90Z" fill="#3f4a5c" />
        <path d="M50 95L41 89v12ZM50 95l9-6v12Z" fill="#7a5cc0" />
        <path
          d="M71 106V95M68 95v-9M74 95v-9M68 95h6"
          stroke="#dfe7ef"
          strokeWidth="2.200"
          {...line}
        />
      </>
    ),
    top: (
      <>
        <path
          d="M28 48C22 26 34 11 51 11S79 24 72 48C73 38 71 32 66 28 58 33 46 26 41 26 36 30 30 34 28 48Z"
          fill="#2a2a30"
        />
        <path
          d="M28 47c-1-6 0-11 2-14M72 47c1-6 0-11-2-14"
          stroke="#b9bcc4"
          strokeWidth="3"
          {...line}
        />
        <path d="M43 17c7-3 15-2 20 3" stroke="#4b4c57" strokeWidth="2.200" {...line} />
      </>
    ),
  },
  // The volcanologist: a cloud of curls, a silver heat coat, a smudge of ash.
  priya: {
    skin: '#9d6540',
    hair: '#241614',
    head: HEADS.oval,
    brow: 3.4,
    nose: 'long',
    behind: (
      <path
        d="M50 2C22-2 6 18 13 34 3 44 5 58 14 62 12 74 24 82 33 76H67C76 82 88 74 86 62 95 58 97 44 87 34 94 18 78-2 50 2Z"
        fill="#241614"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#c3cbd4" />
        <path d="M36 82L30 90 50 112 70 90 64 82 50 96Z" fill="#8f9aa8" />
        <path
          d="M14 104l12-8M86 104l-12-8M22 112l9-6M78 112l-9-6"
          stroke="#eef3f8"
          strokeWidth="2.400"
          {...line}
        />
        <path d="M44 90L50 96 56 90 53 86H47Z" fill="#e4552b" />
      </>
    ),
    onSkin: (
      <>
        <path d="M61 60c4-3 9-2 11 0-2 4-8 4-11 0Z" fill="#2f2a2c" opacity=".55" />
      </>
    ),
    top: (
      <path
        d="M26 47C16 40 20 22 32 24 32 14 46 10 52 17 60 9 74 16 71 25 82 25 82 41 74 47 74 38 70 33 64 33 59 27 52 27 49 31 42 26 35 29 34 34 29 35 27 40 26 47Z"
        fill="#241614"
      />
    ),
  },
  // The stunt cyclist: shaved sides, a red crest, a chipped grin and a star on the jacket.
  callum: {
    skin: '#f4cdb0',
    hair: '#c9502a',
    brows: '#9c3a1b',
    head: HEADS.square,
    brow: 4,
    nose: 'round',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#f4f7fb" />
        <path d="M4 112C5 98 14 90 24 87L36 112ZM96 112C95 98 86 90 76 87L64 112Z" fill="#2f7fc4" />
        <path d="M36 82L50 100 64 82 69 86 50 108 31 86Z" fill="#d8432f" />
        <path
          d="M50 99l2.500 5 5.500.6-4 3.800 1 5.600-5-2.800-5 2.800 1-5.600-4-3.800 5.500-.6Z"
          fill="#ffb71b"
        />
      </>
    ),
    onSkin: (
      <>
        {freckles('#d08a5e')}
        <path d="M66 41l5-3" stroke="#f4cdb0" strokeWidth="2.400" {...line} />
      </>
    ),
    top: (
      <>
        <path
          d="M26 44C24 30 30 22 36 20L34 34ZM74 44C76 30 70 22 64 20L66 34Z"
          fill="#c9502a"
          opacity=".45"
        />
        <path
          d="M34 33C30 21 32 11 41 9 44 2 57 1 60 8 70 9 71 21 66 32 60 27 54 30 50 26 45 31 39 28 34 33Z"
          fill="#c9502a"
        />
        <path
          d="M42 14c2 4 2 7 1 11M53 10c2 5 2 9 0 13"
          stroke="#e98050"
          strokeWidth="2.400"
          {...line}
        />
      </>
    ),
  },
  // The submarine cook: a high white hat, a striped shirt, a towel on the shoulder.
  zofia: {
    skin: '#f0c4a4',
    hair: '#8c6f5a',
    head: HEADS.round,
    brow: 4,
    nose: 'round',
    behind: <path d="M22 44C18 58 20 68 28 70H72C80 68 82 58 78 44Z" fill="#8c6f5a" />,
    clothes: (
      <>
        <path d={SHOULDERS} fill="#f4f7fb" />
        <path
          d="M8 98C30 89 70 89 92 98M5 107C30 97 70 97 95 107M36 86C44 90 56 90 64 86"
          stroke="#24406b"
          strokeWidth="4"
          {...line}
        />
        <path d="M68 84l14 4 5 24H70Z" fill="#e8b23c" />
        <path d="M71 94l13 2M72 102l13 1" stroke="#c98d17" strokeWidth="2.200" {...line} />
      </>
    ),
    onSkin: (
      <g fill="#e8564a" opacity=".25">
        <ellipse cx="33" cy="60" rx="5.500" ry="4" />
        <ellipse cx="67" cy="60" rx="5.500" ry="4" />
      </g>
    ),
    top: (
      <>
        <path d="M25 46C23 36 27 30 32 28L33 35ZM75 46C77 36 73 30 68 28L67 35Z" fill="#8c6f5a" />
        <path
          d="M28 27C16 23 16 8 30 8 34 1 46 0 51 4 58-1 70 2 71 8 85 9 84 23 72 27Z"
          fill="#f8fafc"
        />
        <path d="M27 24C40 20 60 20 73 24v11C60 30 40 30 27 35Z" fill="#dfe7ef" />
        <path d="M37 11v9M50 8v11M63 11v9" stroke="#cdd8e4" strokeWidth="2.200" {...line} />
      </>
    ),
  },
  // The maths teacher: a flat top, a bow of chalk on the jumper, a pen behind each ear.
  obinna: {
    skin: '#4f3022',
    hair: '#120d0c',
    head: HEADS.long,
    brow: 4,
    nose: 'wide',
    clothes: (
      <>
        {jumper('#e8a13a', '#c97a18')}
        <path d="M43 81L50 91 57 81Z" fill="#f4f7fb" />
        <path
          d="M16 90l5 3M24 87l3 4M78 92l6-2"
          stroke="#fff"
          strokeOpacity=".75"
          strokeWidth="2.600"
          {...line}
        />
      </>
    ),
    onSkin: (
      <path
        d="M31 60C32 74 38 85 50 85S68 74 69 60C67 66 64 62 61 63 55 60 45 60 39 63 36 62 33 66 31 60ZM43 66.500C44 63.500 56 63.500 57 66.500 56 74 44 74 43 66.500Z"
        fill="#120d0c"
        fillRule="evenodd"
        opacity=".9"
      />
    ),
    glasses: roundGlasses('#ffcf5a', 9),
    top: (
      <>
        <path
          d="M27 42L28 8C40 3 60 3 72 8L73 42C71 35 68 32 65 30H35C32 32 29 35 27 42Z"
          fill="#120d0c"
        />
        <path d="M33 11C44 7 56 7 67 11" stroke="#3a2c28" strokeWidth="2.400" {...line} />
        <path d="M20 50l8-20" stroke="#5cc0ff" strokeWidth="3.400" {...line} />
        <path d="M80 50l-8-20" stroke="#ff6251" strokeWidth="3.400" {...line} />
      </>
    ),
  },
  // The underwater welder: a buzz cut, a welding mask pushed up, a burn mark and no smile.
  maren: {
    skin: '#eebf9e',
    hair: '#b7a27c',
    brows: '#8d774f',
    head: HEADS.square,
    brow: 4.4,
    nose: 'small',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#1d2632" />
        <path d="M35 77H65V93C58 98 42 98 35 93Z" fill="#2b3746" />
        <path d="M50 93v19" stroke="#8f9aa8" strokeWidth="2.600" />
        <path d="M8 104l14-12 8 20H7ZM92 104L78 92l-8 20h23Z" fill="#f07f2e" />
      </>
    ),
    onSkin: (
      <>
        <path d="M66 63l6-3M67 67l5-1" stroke="#cf8a6b" strokeWidth="2" {...line} />
        <circle cx="25" cy="60" r="1.800" fill="#dfe7ef" />
        <circle cx="25" cy="55" r="1.800" fill="#dfe7ef" />
      </>
    ),
    top: (
      <>
        <path
          d="M26 44C23 26 35 15 50 15S77 26 74 44C73 36 70 31 66 29H34C30 31 27 36 26 44Z"
          fill="#b7a27c"
        />
        <path d="M23 27C22 8 36 2 50 2S78 8 77 27C66 33 34 33 23 27Z" fill="#3a4757" />
        <path d="M33 10C44 7 56 7 67 10L66 21C56 24 44 24 34 21Z" fill="#101820" />
        <path d="M38 13l9-1.500" stroke="#43d692" strokeWidth="2.400" {...line} />
        <circle cx="24" cy="26" r="3.200" fill="#8f9aa8" />
        <circle cx="76" cy="26" r="3.200" fill="#8f9aa8" />
      </>
    ),
  },
  // The controller: a neat beard, a pressed shirt, the headset that he forgot to take off.
  tariq: {
    skin: '#c88f63',
    hair: '#1f1a1b',
    head: HEADS.oval,
    brow: 4.6,
    nose: 'long',
    clothes: shirt(
      '#a9c7e6',
      '#dbe8f5',
      <>
        <path d="M46 94h8l2 18H44Z" fill="#26345c" />
        <path d="M71 98h13v9H71Z" fill="#f4f7fb" />
        <path d="M74 101h7M74 104h4" stroke="#26345c" strokeWidth="1.600" />
      </>,
    ),
    onSkin: (
      <path
        d="M27 50C27 68 34 82 50 82S73 68 73 50C72 58 68 62 64 63 57 59 43 59 36 63 32 62 28 58 27 50ZM42 66C44 63.500 56 63.500 58 66 57 74 43 74 42 66Z"
        fill="#1f1a1b"
        fillRule="evenodd"
      />
    ),
    top: (
      <>
        <path
          d="M27 48C21 28 33 12 50 12S79 28 73 48C73 39 70 34 65 32 60 26 44 27 37 30 31 34 28 39 27 48Z"
          fill="#1f1a1b"
        />
        <path d="M36 18C44 13 56 13 64 18" stroke="#433a3b" strokeWidth="2.200" {...line} />
        <path d="M74 46C80 4 30 4 26 40" stroke="#dfe7ef" strokeWidth="4" {...line} />
        <rect x="70" y="42" width="11" height="18" rx="5.500" fill="#dfe7ef" />
        <path d="M75 60C74 72 68 77 59 77" stroke="#dfe7ef" strokeWidth="2.800" {...line} />
        <rect x="54" y="74.500" width="8" height="5" rx="2.500" fill="#16253d" />
      </>
    ),
  },
  // The glacier researcher: a white plait, a storm-blue anorak, a yellow note on the sleeve.
  odile: {
    skin: '#efcdb6',
    hair: '#eceff3',
    brows: '#aab2bd',
    head: HEADS.heart,
    brow: 3,
    nose: 'sharp',
    behind: (
      <>
        <path d="M21 44C17 18 34 9 50 9S83 18 79 44L78 58H22Z" fill="#dbe1e8" />
        <path
          d="M24 56c-9 5-10 11-6 16-6 4-6 10-2 14-3 5-1 9 1 12h10c3-4 3-8 0-12 5-4 4-9 1-13 4-5 3-11 0-17Z"
          fill="#eceff3"
        />
        <path d="M16 97h12" stroke="#5cc0ff" strokeWidth="4" />
      </>
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#3a6ea5" />
        <path d="M33 79C38 94 62 94 67 79l7 8C66 103 34 103 26 87Z" fill="#e9dcc4" />
        <path d="M50 98v14" stroke="#264d78" strokeWidth="2.600" />
        <path d="M72 96l12-2 2 11-12 2Z" fill="#ffd84d" />
        <path
          d="M75 99l7-1.200M75.500 102.500l5-.9"
          stroke="#8a6a00"
          strokeWidth="1.400"
          {...line}
        />
      </>
    ),
    onSkin: (
      <path
        d="M32 55l-3-1.500M32 58l-3 .5M68 55l3-1.500M68 58l3 .5M37 64q-2 4 0 7M63 64q2 4 0 7"
        stroke="#c99a7d"
        strokeWidth="1.500"
        {...line}
      />
    ),
    top: (
      <>
        <path
          d="M25 47C20 24 34 10 50 10S80 24 75 47C74 38 69 30 57 24 46 32 31 32 25 47Z"
          fill="#eceff3"
        />
        <path
          d="M35 21C43 15 52 14 60 17M66 24c4 4 6 8 7 13"
          stroke="#c6cfd9"
          strokeWidth="2.200"
          {...line}
        />
      </>
    ),
  },
  // The goalkeeper: a band round the forehead, a number one, gloves he has kept on.
  davi: {
    skin: '#8d5a3a',
    hair: '#1a1211',
    head: HEADS.oval,
    brow: 3.6,
    nose: 'wide',
    behind: (
      <path
        d="M22 40C10 34 14 14 30 14 36 2 64 2 70 14 86 14 90 34 78 40L76 54H24Z"
        fill="#1a1211"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#37b36c" />
        <path d="M36 82C42 91 58 91 64 82l4 4C60 98 40 98 32 86Z" fill="#1f8a4d" />
        <path d="M47 99l5-3v15" stroke="#fff" strokeWidth="4" {...line} />
        <path d="M6 112C4 102 10 96 16 98l3 4 2-7c3-1 5 1 5 4l1 13Z" fill="#ffc531" />
        <path d="M94 112c2-10-4-16-10-14l-3 4-2-7c-3-1-5 1-5 4l-1 13Z" fill="#ffc531" />
      </>
    ),
    top: (
      <>
        <path
          d="M26 46C19 32 28 18 37 20 41 13 50 14 53 18 60 13 70 17 71 25 79 29 78 40 74 46 73 38 70 34 65 33H35C30 34 27 38 26 46Z"
          fill="#1a1211"
        />
        <path d="M26 32C40 26 60 26 74 32v7C60 33 40 33 26 39Z" fill="#f4f7fb" />
        <path
          d="M26 36.500C40 30.500 60 30.500 74 36.500"
          stroke="#d8432f"
          strokeWidth="1.800"
          fill="none"
        />
      </>
    ),
  },
};

/** The blue suit of the agency, with a name plate and the sewn patch. */
const suit = (behind: ReactNode) => (
  <>
    {behind}
    <path d={SHOULDERS} fill="#2f6fb3" />
    <path d="M36 80C42 92 58 92 64 80l7 6C64 101 36 101 29 86Z" fill="#1f4f86" />
    <path d="M50 97v15" stroke="#dfe7ef" strokeWidth="2.200" />
    <path
      d="M7 104C10 95 17 91 25 88M93 104C90 95 83 91 75 88"
      stroke="#ffb71b"
      strokeWidth="2.800"
      {...line}
    />
    <path d="M22 98h16v7H22Z" fill="#16253d" />
    <path d="M25 101.500h10" stroke="#dfe7ef" strokeWidth="1.600" />
    <circle cx="71" cy="101" r="7.500" fill="#16253d" />
    <circle cx="71" cy="101" r="5.500" fill="none" stroke="#ffb71b" strokeWidth="1.600" />
    <path d="M71 97l2.500 6h-5Z" fill="#f4f7fb" />
  </>
);

/** Somebody who wants to fly, or who already wears the suit. */
export function Portrait({
  person,
  mood = 'calm',
  facing = 0,
  suited = false,
}: {
  person: string;
  mood?: Mood;
  facing?: -1 | 0 | 1;
  suited?: boolean;
}) {
  const drawn = DRAWN[person];
  const nature = ASTRONAUTS[person]?.nature;
  if (!drawn || !nature) return null;
  const look = { ...drawn, nature, ...(suited && { clothes: suit(null) }) };
  return <Face portrait={person} look={look} mood={mood} facing={facing} />;
}
