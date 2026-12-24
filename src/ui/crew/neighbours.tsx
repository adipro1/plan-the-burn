import {
  freckles,
  HEADS,
  helmet,
  jumper,
  line,
  type Look,
  overall,
  roundGlasses,
  shirt,
  SHOULDERS,
} from './looks.tsx';

/** The people around the field, drawn like the crew. The keys are those of `NEIGHBOURS`. */
export const NEIGHBOUR_LOOKS: Readonly<Record<string, Look>> = {
  // A hat that has seen all weather, and the crook over the shoulder.
  shepherd: {
    nature: 'optimist',
    skin: '#d9a27a',
    hair: '#c9c3b8',
    brows: '#8f877a',
    head: HEADS.long,
    brow: 4.6,
    nose: 'long',
    behind: (
      <path
        d="M90 112V34C90 16 72 14 73 26"
        stroke="#8a5a34"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#5f6b4a" />
        <path d="M38 82L50 95 41 104 31 87ZM62 82L50 95 59 104 69 87Z" fill="#e8dfcc" />
        <path
          d="M10 112c-2-12 4-20 13-22 6-1 10 3 12 9l5 13ZM90 112c2-12-4-20-13-22-6-1-10 3-12 9l-5 13Z"
          fill="#efe6d4"
        />
        <path
          d="M15 103q3-4 6 0t6 0M72 103q3-4 6 0t6 0"
          stroke="#cfc3aa"
          strokeWidth="2.200"
          {...line}
        />
      </>
    ),
    onSkin: (
      <path
        d="M28 52C28 76 36 92 50 92S72 76 72 52C71 58 68 60 65 60 57 56 43 56 35 60 32 60 29 58 28 52Z"
        fill="#c9c3b8"
      />
    ),
    top: (
      <>
        <path d="M30 33C29 12 38 5 45 9 48 11 52 11 55 9 62 5 71 12 70 33Z" fill="#6b4c33" />
        <path d="M30 26C42 30 58 30 70 26V34H30Z" fill="#3d2a1c" />
        <path
          d="M8 33C26 27 74 27 92 33 94 38 88 40 82 38 64 33 36 33 18 38 12 40 6 38 8 33Z"
          fill="#7d5a3d"
        />
      </>
    ),
  },
  // The veil is up, because it is only you.
  beekeeper: {
    nature: 'optimist',
    skin: '#f0c4a0',
    hair: '#b5532a',
    head: HEADS.round,
    brow: 3,
    nose: 'small',
    behind: (
      <>
        <path d="M14 30C10 62 14 84 26 96H74C86 84 90 62 86 30Z" fill="#dfe6ee" opacity=".32" />
        <path d="M22 40C18 58 20 72 26 80H74C80 72 82 58 78 40Z" fill="#b5532a" />
      </>
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#f1ead9" />
        <path d="M34 82L50 98 66 82 70 90 50 108 30 90Z" fill="#d9cdb2" />
        <path d="M50 100v12" stroke="#b8a988" strokeWidth="2.200" {...line} />
      </>
    ),
    onSkin: freckles('#c9763f'),
    top: (
      <>
        <path
          d="M24 46C24 34 30 27 50 27S76 34 76 46C70 38 62 35 50 35S30 38 24 46Z"
          fill="#b5532a"
        />
        <path d="M31 27C31 10 38 5 50 5S69 10 69 27Z" fill="#f0cf82" />
        <path d="M31 21C42 25 58 25 69 21V28H31Z" fill="#3b7a57" />
        <path
          d="M9 29C26 23 74 23 91 29 92 33 86 35 80 34 62 30 38 30 20 34 14 35 8 33 9 29Z"
          fill="#e3b95c"
        />
        <g transform="translate(84 13) rotate(-14)">
          <path d="M-2-4c-5-6-9-1-4 3ZM2-4c4-7 9-3 4 2Z" fill="#eaf4ff" opacity=".9" />
          <ellipse rx="7" ry="4.600" fill="#ffb71b" />
          <path d="M-2-4.400v8.800M2-4.400v8.800" stroke="#2b1a08" strokeWidth="2.200" />
        </g>
      </>
    ),
  },
  // A tie with a crease from the sixties, and chalk where chalk always ends up.
  teacher: {
    nature: 'perfectionist',
    skin: '#6b432e',
    hair: '#b9b6b2',
    head: HEADS.long,
    brow: 3.6,
    nose: 'wide',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#7a5a3c" />
        <path d="M37 82L50 112 63 82Z" fill="#f4f7fb" />
        <path d="M46 91h8l-2 5 3 16H45l3-16Z" fill="#2f7a86" />
        <path
          d="M37 81L25 87 32 100 29 103 45 112H50L38 86ZM63 81L75 87 68 100 71 103 55 112H50L62 86Z"
          fill="#8f6c4a"
        />
        <path d="M76 100h11v9H76Z" fill="#6a4c31" />
        <path d="M80 94v8" stroke="#fff" strokeWidth="3.400" strokeLinecap="round" />
        <path
          d="M14 104l7-3M15 108l5-2"
          stroke="#f4f7fb"
          strokeOpacity=".7"
          strokeWidth="1.800"
          {...line}
        />
      </>
    ),
    onSkin: (
      <path d="M42 61.500C44 58 56 58 58 61.500 54 63.500 46 63.500 42 61.500Z" fill="#b9b6b2" />
    ),
    glasses: roundGlasses('#e8c25a', 9),
    top: (
      <path
        d="M28 47C23 40 23 27 29 22 31 12 41 9 50 9S69 12 71 22C77 27 77 40 72 47 72 38 70 32 66 28 56 24 44 24 34 28 30 32 28 38 28 47Z"
        fill="#b9b6b2"
      />
    ),
  },
  // She built half the village, and the other half annoys her.
  builder: {
    nature: 'daredevil',
    skin: '#e9b48f',
    hair: '#d8a24a',
    brows: '#a87427',
    head: HEADS.square,
    brow: 4,
    nose: 'round',
    behind: <path d="M72 40c12 4 14 14 10 21 5 6 3 15-2 19l-9-3c2-8 1-14-1-20Z" fill="#d8a24a" />,
    clothes: (
      <>
        {overall('#c8402f', '#4a5a70')}
        <path d="M43 100h14v12H43Z" fill="#3b495c" />
        <path d="M47 92v12M53 95v9" stroke="#ffcf5a" strokeWidth="3" {...line} />
      </>
    ),
    onSkin: <path d="M64 60l7-3" stroke="#8a5a34" strokeWidth="3" strokeOpacity=".45" {...line} />,
    top: (
      <>
        <path d="M26 45C25 36 29 32 34 31L30 47ZM74 45C75 36 71 32 66 31L70 47Z" fill="#d8a24a" />
        {helmet('#ff8a3d', '#d8632a')}
      </>
    ),
  },
  // The hat is older than most trees here.
  gardener: {
    nature: 'worrier',
    skin: '#b97a52',
    hair: '#4a3029',
    head: HEADS.heart,
    brow: 3,
    nose: 'small',
    behind: <path d="M22 40C14 56 16 72 24 84H76C84 72 86 56 78 40Z" fill="#4a3029" />,
    clothes: overall('#f2d6df', '#4f8a4a'),
    top: (
      <>
        <path
          d="M25 47C23 34 32 26 50 26S77 34 75 47C68 40 62 36 52 33 44 38 34 41 25 47Z"
          fill="#4a3029"
        />
        <path d="M30 28C30 11 38 6 50 6S70 11 70 28Z" fill="#dcc28a" />
        <path d="M30 21C42 25 58 25 70 21V29H30Z" fill="#c8506a" />
        <path
          d="M6 32C24 24 76 24 94 32 96 36 88 38 80 36 62 31 38 31 20 36 12 38 4 36 6 32Z"
          fill="#cbae70"
        />
        <g transform="translate(68 21)">
          {[0, 72, 144, 216, 288].map((turn) => (
            <ellipse
              key={turn}
              cy="-5"
              rx="3.400"
              ry="4.600"
              fill="#fff"
              transform={`rotate(${String(turn)})`}
            />
          ))}
          <circle r="3" fill="#ffb71b" />
        </g>
      </>
    ),
  },
  // Yellow from top to bottom, in every weather.
  fisherman: {
    nature: 'grumbler',
    skin: '#dd9e7c',
    hair: '#f1efe9',
    brows: '#c9c5bb',
    head: HEADS.square,
    brow: 5,
    nose: 'wide',
    clothes: (
      <>
        {jumper('#f4f7fb', '#29507e')}
        <path
          d="M5 104C6 92 18 87 32 85L42 112H4ZM95 104C94 92 82 87 68 85L58 112H96Z"
          fill="#f2b51d"
        />
        <path d="M32 85L42 112M68 85L58 112" stroke="#c98d0c" strokeWidth="2.400" {...line} />
      </>
    ),
    onSkin: (
      <path
        d="M25 48C21 74 32 96 50 96S79 74 75 48C74 56 70 59 65 59 56 55 44 55 35 59 30 59 26 56 25 48Z"
        fill="#f1efe9"
      />
    ),
    top: (
      <>
        <path d="M24 36C23 13 35 4 50 4S77 13 76 36Z" fill="#f2b51d" />
        <path d="M58 5C70 9 77 18 76 36H66C67 22 64 12 58 5Z" fill="#d99a10" />
        <path d="M50 4v28" stroke="#c98d0c" strokeWidth="2" />
        <path
          d="M16 40C20 30 34 28 50 28S80 30 84 40C88 46 84 50 80 46 70 36 30 36 20 46 16 50 12 46 16 40Z"
          fill="#ffc531"
        />
      </>
    ),
  },
  // There is always paint somewhere, and she never knows where.
  painter: {
    nature: 'dreamer',
    skin: '#f5d3ba',
    hair: '#2c2430',
    head: HEADS.oval,
    brow: 3,
    nose: 'sharp',
    behind: (
      <path
        d="M21 34C14 52 16 68 20 76 30 80 34 74 34 66H66C66 74 70 80 80 76 84 68 86 52 79 34Z"
        fill="#2c2430"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#e9e4d6" />
        <path d="M35 82C38 92 62 92 65 82L69 87C63 99 37 99 31 87Z" fill="#7a5cc0" />
        <circle cx="21" cy="101" r="4" fill="#5cc0ff" />
        <circle cx="29" cy="107" r="2.600" fill="#ff6251" />
        <circle cx="79" cy="99" r="3.200" fill="#43d692" />
        <path d="M71 106q5-3 9 1" stroke="#ffb71b" strokeWidth="3.600" {...line} />
      </>
    ),
    onSkin: (
      <>
        <path d="M65 60l8-4" stroke="#5cc0ff" strokeWidth="4" {...line} />
        <path d="M67 64l4-2" stroke="#ffb71b" strokeWidth="3" {...line} />
      </>
    ),
    top: (
      <>
        <path d="M25 47C23 30 32 22 50 22S77 30 75 47L72 39H29Z" fill="#2c2430" />
        <path d="M36 26v13M46 24v15M56 24v15M66 27v12" stroke="#4a3f50" strokeWidth="1.800" />
        <path
          d="M20 29C10 20 22 4 48 4 76 3 92 12 86 23 82 30 62 27 50 28 38 29 26 34 20 29Z"
          fill="#d8432f"
        />
        <path d="M22 28C38 24 66 24 84 25 76 30 60 27 50 28 38 29 28 32 22 28Z" fill="#a62f20" />
        <path d="M50 5l3-6" stroke="#a62f20" strokeWidth="4" {...line} />
      </>
    ),
  },
  // Dressed for the opera since 1974.
  widow: {
    nature: 'daredevil',
    skin: '#f2cfb8',
    hair: '#eceaf0',
    brows: '#a9a4b3',
    head: HEADS.heart,
    brow: 2.6,
    nose: 'sharp',
    behind: (
      <>
        <circle cx="50" cy="9" r="13" fill="#d9d6e0" />
        <path d="M24 30C17 40 20 54 27 60H73C80 54 83 40 76 30Z" fill="#d9d6e0" />
      </>
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#2a2440" />
        <path d="M37 74H63V88C58 93 42 93 37 88Z" fill="#2a2440" />
        <path
          d="M36 86C42 96 58 96 64 86"
          stroke="#f4f7fb"
          strokeWidth="4"
          strokeDasharray="0.100 5.600"
          {...line}
        />
        <circle cx="50" cy="103" r="5" fill="#ffcf5a" />
        <circle cx="50" cy="103" r="2.800" fill="#c8506a" />
      </>
    ),
    onSkin: (
      <>
        <circle cx="25" cy="62" r="3" fill="#fff" />
        <circle cx="75" cy="62" r="3" fill="#fff" />
        <path d="M33 57l-3 1.500M67 57l3 1.500" stroke="#c78f78" strokeWidth="1.600" {...line} />
      </>
    ),
    top: (
      <>
        <path
          d="M25 46C20 24 33 11 50 11S80 24 75 46C74 36 68 28 58 25 50 31 36 33 30 34 27 38 26 41 25 46Z"
          fill="#eceaf0"
        />
        <path
          d="M34 20C40 15 47 14 53 17M44 5C47 2 53 2 56 5"
          stroke="#c6c2d1"
          strokeWidth="2.200"
          {...line}
        />
      </>
    ),
  },
  // The chain is heavy, but somebody has to wear it.
  mayor: {
    nature: 'miser',
    skin: '#f0bb9c',
    hair: '#7a5236',
    head: HEADS.round,
    brow: 4,
    nose: 'round',
    clothes: (
      <>
        <path d={SHOULDERS} fill="#26345c" />
        <path d="M37 82L50 108 63 82Z" fill="#f4f7fb" />
        <path d="M50 92L40 86v13ZM50 92l10-6v13Z" fill="#a62f40" />
        <path
          d="M22 88C26 104 38 112 50 112S74 104 78 88"
          stroke="#ffcf5a"
          strokeWidth="5"
          strokeDasharray="6 3.400"
          fill="none"
        />
        <circle cx="50" cy="110" r="7" fill="#ffb71b" />
      </>
    ),
    onSkin: (
      <>
        <ellipse cx="33" cy="60" rx="5" ry="3.400" fill="#e8564a" opacity=".22" />
        <ellipse cx="67" cy="60" rx="5" ry="3.400" fill="#e8564a" opacity=".22" />
        <path
          d="M50 61C45 58 36 60 33 65 30 66 28 64 28 61 26 68 33 71 39 70 44 69 48 67 50 65 52 67 56 69 61 70 67 71 74 68 72 61 72 64 70 66 67 65 64 60 55 58 50 61Z"
          fill="#7a5236"
        />
      </>
    ),
    top: (
      <>
        <path d="M25 54C18 50 17 34 25 28L28 45ZM75 54C82 50 83 34 75 28L72 45Z" fill="#7a5236" />
        <path d="M27 31C34 19 56 13 72 25 60 20 42 22 27 31Z" fill="#7a5236" />
        <path
          d="M45 26C51 23 58 23 63 26"
          stroke="#fff"
          strokeOpacity=".45"
          strokeWidth="3"
          {...line}
        />
      </>
    ),
  },
  // Something has moved into the beard. He does not mind.
  hermit: {
    nature: 'dreamer',
    skin: '#c99672',
    hair: '#8d8478',
    brows: '#6d655a',
    head: HEADS.long,
    brow: 5,
    nose: 'long',
    behind: (
      <path
        d="M50 5C24 3 12 22 15 44 7 58 12 78 16 92 24 104 76 104 84 92 88 78 93 58 85 44 88 22 76 3 50 5Z"
        fill="#776e62"
      />
    ),
    clothes: (
      <>
        <path d={SHOULDERS} fill="#6a5238" />
        <path d="M66 96l10-3 3 9-10 3Z" fill="#8f7146" />
        <path
          d="M66 96l10-3 3 9-10 3Z"
          stroke="#e8dfcc"
          strokeWidth="1.400"
          strokeDasharray="2 2"
          fill="none"
        />
      </>
    ),
    onSkin: null,
    top: (
      <>
        <path
          d="M27 50C22 74 26 104 50 111 74 104 78 74 73 50 72 57 69 60 65 60 58 57 42 57 35 60 31 60 28 57 27 50ZM42 66.500C46 64 54 64 58 66.500 57 72 43 72 42 66.500Z"
          fill="#8d8478"
          fillRule="evenodd"
        />
        <path
          d="M36 72c0 12 4 20 8 26M64 72c0 12-4 20-8 26M50 78v22"
          stroke="#6d655a"
          strokeWidth="2"
          {...line}
        />
        <path
          d="M27 52C19 38 20 16 36 10 48 4 66 6 74 16 82 26 80 42 73 52 74 40 70 30 62 26 56 32 40 34 34 32 29 38 28 44 27 52Z"
          fill="#8d8478"
        />
        <path d="M66 17c1-9 10-12 15-9 0 7-7 12-15 9Z" fill="#5fae5a" />
        <path d="M66 17l10-6" stroke="#2f6b34" strokeWidth="1.600" {...line} />
      </>
    ),
  },
};
