import type { Look } from '../agency/Patch.tsx';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const CREAM = '#f3f0e6';
const NIGHT = '#12203a';
const GOLD = '#ffcf5a';
const sea = (color: string, at = 70) => (
  <path d={`M0 ${String(at)}q8-6 17 0t17 0 17 0 17 0 17 0 17 0V100H0z`} fill={color} />
);
const dot = (x: number, y: number, r = 2, color = '#fff') => (
  <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r={r} fill={color} />
);

/** Patches of the jobs with a character. */
export const JOB_LOOKS = {
  /** A lander with its legs out, and the Earth very far away. */
  'moon-robot': {
    cloth: NIGHT,
    edge: GOLD,
    shape: 'round',
    picture: (
      <>
        {[dot(24, 34), dot(72, 20, 1.6), dot(82, 46), dot(36, 18, 1.5)]}
        <circle cx="64" cy="33" r="7" fill="#2f86c9" />
        <path d="M60 30c3-3 6-1 7 1s2 3-1 4-7-1-6-5z" fill="#4fae6a" />
        <path d="M0 74c30-9 70-9 100 0v26H0z" fill="#cfd3dc" />
        <ellipse cx="24" cy="84" rx="9" ry="2.600" fill="#9da5b7" />
        <ellipse cx="78" cy="87" rx="7" ry="2.200" fill="#9da5b7" />
        <path
          d="M38 58L26 76M60 58l12 18M21 77h10M67 77h10"
          stroke={CREAM}
          strokeWidth="4"
          {...line}
        />
        <path d="M34 44h30l4 16H30z" fill={GOLD} />
        <path d="M41 32h16v12H41z" fill={CREAM} />
        <circle cx="49" cy="38" r="3.600" fill={NIGHT} />
        <path d="M43 60h12l3 7H40z" fill="#8f97a8" />
      </>
    ),
  },
  /** Half of a rocket on its way home with a shopping bag. */
  groceries: {
    cloth: '#2c7dad',
    edge: '#ffe3b0',
    shape: 'shield',
    picture: (
      <>
        {sea('#17466b', 74)}
        <path d="M26 72h48l-5 8H31z" fill={NIGHT} />
        <path d="M43 22h14v42H43z" fill={CREAM} />
        <path d="M43 50h14v14H43z" fill="#4a4f5c" />
        <path d="M43 30h14v5H43z" fill="#d8432f" />
        <path d="M44 62L34 72M56 62l10 10" stroke={CREAM} strokeWidth="3.500" {...line} />
        <path d="M66 28h18l-2 20H68z" fill="#d9a35f" />
        <path d="M70 28c0-9 10-9 10 0" stroke="#7a4a2c" strokeWidth="2.500" {...line} />
        <path d="M68 28c1-8 6-10 6-2zM77 27l5-11 3 2-4 10z" fill="#4fae6a" />
      </>
    ),
  },
  'space-lighthouse': {
    cloth: '#17345f',
    edge: CREAM,
    shape: 'shield',
    picture: (
      <>
        <path d="M50 30L4 16v26zM50 30l46-14v26z" fill="#ffe27a" opacity="0.8" />
        {sea('#0c1f3d', 76)}
        <path d="M42 38h16l6 44H36z" fill={CREAM} />
        <path d="M41 48h18l1.500 11h-21zM38 70h24l1.500 11h-27z" fill="#d8432f" />
        <path d="M43 24h14v14H43z" fill="#ffe27a" />
        <path d="M39 24l11-9 11 9zM40 36h20v4H40z" fill="#d8432f" />
      </>
    ),
  },
  'choir-radio': {
    cloth: '#e0a92e',
    edge: '#7a2f4a',
    shape: 'round',
    picture: (
      <>
        {[24, 50, 76].map((x, i) => (
          <g key={x} transform={`translate(${String(x)} ${String(i === 1 ? 56 : 62)})`}>
            <path d="M-13 40c0-22 26-22 26 0z" fill="#7a2f4a" />
            <circle r="11" fill="#f0c7a0" />
            <ellipse cy="4" rx="3.500" ry="4.500" fill="#5b1530" />
            <path d="M-6-2h3M3-2h3" stroke="#3a2410" strokeWidth="2.500" />
          </g>
        ))}
        <path d="M34 34V16l14-3v17M62 32V18" stroke={CREAM} strokeWidth="4" {...line} />
        {[dot(30, 34, 5, CREAM), dot(44, 30, 5, CREAM), dot(58, 32, 5, CREAM)]}
      </>
    ),
  },
  'sourdough-start': {
    cloth: '#b5673a',
    edge: '#ffe9c4',
    shape: 'square',
    picture: (
      <>
        <path d="M30 46h40l-3 38H33z" fill="#dfeaf2" />
        <path d="M32 58h36l-2 24H34z" fill="#f0ddb4" />
        <path d="M27 48c-4-22 50-24 46 0-4 7-10 1-14 5s-12 2-16-1-12 3-16-4z" fill="#f7e9c8" />
        <path d="M40 20l28-6 3 8-29 6z" fill="#d8432f" />
        {[dot(41, 40, 3, '#d9bf8a'), dot(56, 36, 4, '#d9bf8a'), dot(47, 66, 3), dot(57, 72, 2.4)]}
        <path d="M42 70q8 6 16 0" stroke="#7a4a24" strokeWidth="3" {...line} />
      </>
    ),
  },
  'seed-bank': {
    cloth: '#2f7a46',
    edge: '#f1d38a',
    shape: 'triangle',
    picture: (
      <>
        <path d="M50 74V44" stroke="#bff08a" strokeWidth="5" {...line} />
        <path
          d="M50 52c-2-14-14-18-24-16 2 12 10 18 24 16zM50 46c2-13 12-18 22-15-1 11-9 17-22 15z"
          fill="#bff08a"
        />
        <path d="M24 72h52v20H24z" fill="#8a5426" />
        <path d="M24 72h52v6H24z" fill="#c98a4a" />
        <path d="M41 82h18v7H41z" fill={CREAM} />
      </>
    ),
  },
  'crystal-garden': {
    cloth: '#1d1440',
    edge: '#c9a6ff',
    shape: 'shield',
    picture: (
      <>
        <path d="M50 18l10 12v44H40V30z" fill="#c9a6ff" />
        <path d="M50 18v56h10V30z" fill="#9166e0" />
        <path d="M30 40l8 8v26H22V50z" fill="#8ff0e0" />
        <path d="M30 40v34h8V48z" fill="#46b8a8" />
        <path d="M70 34l8 10v30H62V44z" fill="#ff9ad0" />
        <path d="M70 34v40h8V44z" fill="#d25f9f" />
        <path d="M16 74h68l-9 12H25z" fill="#5b4a80" />
      </>
    ),
  },
  /** Own rockets have patches with the curve of the Earth. */
  'weather-balloon': {
    cloth: '#2f7fd0',
    edge: CREAM,
    shape: 'shield',
    picture: (
      <>
        <path d="M0 74q50-22 100 0v26H0z" fill="#fff" opacity="0.9" />
        <circle cx="34" cy="38" r="16" fill={CREAM} />
        <path d="M34 22a16 16 0 010 32c7-9 7-23 0-32z" fill="#d8cfb6" />
        <path d="M30 53h8l-2 5h-4zM34 58v12" stroke={CREAM} strokeWidth="2" {...line} />
        <path d="M29 69h10v8H29z" fill={GOLD} />
        <path d="M66 18c7 7 9 16 9 25v23H57V43c0-9 2-18 9-25z" fill={CREAM} />
        <path d="M66 18c4 4 7 9 8 15H58c1-6 4-11 8-15z" fill="#d8432f" />
        <path d="M57 54l-8 10v8l8-4zM75 54l8 10v8l-8-4z" fill="#d8432f" />
        <path d="M61 68h10l-5 17z" fill={GOLD} />
      </>
    ),
  },
  'edge-of-space': {
    cloth: '#0b1a33',
    edge: '#5cc0ff',
    shape: 'triangle',
    picture: (
      <>
        <path d="M0 72q50-20 100 0v28H0z" fill="#5cc0ff" />
        <path d="M0 80q50-20 100 0v20H0z" fill="#2f7f56" />
        {dot(34, 46, 2, CREAM)}
        {dot(66, 40, 2.4, CREAM)}
        {dot(68, 60, 1.6, CREAM)}
        <path d="M50 20c6 6 8 14 8 22v18H42V42c0-8 2-16 8-22z" fill={CREAM} />
        <path d="M50 20c4 4 6 8 7 13H43c1-5 3-9 7-13z" fill={GOLD} />
        <path d="M42 50l-8 9v8l8-4zM58 50l8 9v8l-8-4z" fill={GOLD} />
        <path d="M45 62h10l-5 20z" fill="#ff8a3d" />
      </>
    ),
  },
  'above-stations': {
    cloth: '#20103a',
    edge: GOLD,
    shape: 'round',
    picture: (
      <>
        <path d="M0 84q50-16 100 0v16H0z" fill="#5cc0ff" />
        {dot(24, 34, 2, CREAM)}
        {dot(78, 26, 2.4, CREAM)}
        {dot(80, 50, 1.8, CREAM)}
        <path d="M10 66h12v12H10zM40 66h12v12H40z" fill="#5b8fd6" />
        <path d="M22 70h18v5H22z" fill={CREAM} />
        <path d="M27 66h8v13h-8z" fill={CREAM} />
        <path d="M60 12c7 7 9 16 9 25v17H51V37c0-9 2-18 9-25z" fill={CREAM} />
        <path d="M60 12c4 4 7 9 8 15H52c1-6 4-11 8-15z" fill="#d8432f" />
        <path d="M51 45l-8 9v7l8-3zM69 45l8 9v7l-8-3z" fill="#d8432f" />
        <path d="M54 56h12l-6 24z" fill={GOLD} />
      </>
    ),
  },
  'chess-link': {
    cloth: '#0f6f8c',
    edge: CREAM,
    shape: 'square',
    picture: (
      <>
        {sea('#0a4c66', 78)}
        <path
          d="M20 82h26v-7H20zM24 74l4-22h10l4 22zM24 50h18v-6H24zM24 42V32h5v4h2v-4h5v4h2v-4h4v10z"
          fill={CREAM}
        />
        <path
          d="M54 82h26v-7H54zM58 74c2-12 4-14 5-24-6 4-9 2-9-2 5-3 7-14 13-16l1-5 4 5c8 6 9 20 6 42z"
          fill={NIGHT}
        />
        <path d="M34 22q16-14 32 0" stroke={GOLD} strokeWidth="4" strokeDasharray="1 8" {...line} />
      </>
    ),
  },
  'whale-song': {
    cloth: '#123c5c',
    edge: '#8fe3e8',
    shape: 'round',
    picture: (
      <>
        {sea('#0b2a44', 62)}
        <path
          d="M16 58c2-22 44-26 58 0 6 0 10-6 9-14 7 3 10 1 13-2 0 10-6 18-14 20-6 18-60 20-66-4z"
          fill="#5fb7d4"
        />
        <path d="M20 64c14 8 38 8 52 0-8 14-44 16-52 0z" fill={CREAM} />
        {dot(32, 54, 3, NIGHT)}
        <path d="M46 30q-3-9-12-9M46 30q3-9 12-9" stroke="#8fe3e8" strokeWidth="4" {...line} />
      </>
    ),
  },
  'city-lights': {
    cloth: '#0c1226',
    edge: GOLD,
    shape: 'triangle',
    picture: (
      <>
        <circle cx="50" cy="28" r="8" fill={CREAM} />
        <circle cx="54" cy="25" r="8" fill="#0c1226" />
        <path d="M10 96V68h14V56h14v12h8V44h16v20h10V54h14v42z" fill="#27365f" />
        {[
          [30, 62],
          [18, 76],
          [30, 80],
          [51, 52],
          [57, 60],
          [51, 70],
          [66, 74],
          [77, 62],
          [80, 76],
          [44, 82],
          [59, 84],
        ].map(([x = 0, y = 0]) => (
          <path
            key={`${String(x)} ${String(y)}`}
            d={`M${String(x)} ${String(y)}h4v5h-4z`}
            fill={GOLD}
          />
        ))}
      </>
    ),
  },
  'ice-report': {
    cloth: '#4fa6cf',
    edge: '#ffffff',
    shape: 'shield',
    picture: (
      <>
        <path d="M22 54l14-26 12 12 10-16 20 30z" fill="#fff" />
        <path d="M36 28l12 12-6 14H28zM58 24l6 30H48z" fill="#d6effa" />
        {sea('#1c5f8c', 56)}
        <path d="M28 62h44l-8 18-14 8-12-10z" fill="#a9dcf0" opacity="0.75" />
      </>
    ),
  },
  'eclipse-hunt': {
    cloth: '#20103a',
    edge: '#ff8a3d',
    shape: 'round',
    picture: (
      <>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
          <path
            key={turn}
            d="M46 26l4-16 4 16z"
            fill="#ffcf5a"
            transform={`rotate(${String(turn)} 50 46)`}
          />
        ))}
        <circle cx="50" cy="46" r="23" fill="#fff3c4" />
        <circle cx="50" cy="46" r="19.500" fill="#0c0618" />
        {sea('#3a1d5e', 80)}
        <path d="M34 82h32l-5 8H39z" fill={CREAM} />
      </>
    ),
  },
  'lost-glove': {
    cloth: '#33507d',
    edge: '#ff8a3d',
    shape: 'square',
    picture: (
      <>
        <path
          d="M34 66V38c0-6 7-6 7 0V24c0-7 8-7 8 0v-3c0-7 8-7 8 0v6c0-6 8-6 8 1v18l6-8c5-5 11 0 7 6L66 66z"
          fill={CREAM}
        />
        <path d="M41 38v12M49 26v22M57 28v20" stroke="#b9c2cc" strokeWidth="2.500" {...line} />
        <path d="M31 66h38v16H31z" fill="#ff8a3d" />
        <path d="M31 72h38v4H31z" fill="#b5531a" />
        {[dot(18, 22, 2.4), dot(84, 24, 1.8), dot(20, 50, 1.6)]}
      </>
    ),
  },
  'time-capsule': {
    cloth: '#7c8a4a',
    edge: '#3a2410',
    shape: 'triangle',
    picture: (
      <>
        <path d="M34 48c0-14 32-14 32 0v36H34z" fill="#c3d0de" />
        <path d="M34 56h32v8H34z" fill="#d8432f" />
        <circle cx="50" cy="60" r="9" fill={CREAM} />
        <path d="M50 54v6l4 3" stroke={NIGHT} strokeWidth="2.600" {...line} />
        <path d="M22 84h56v10H22z" fill="#5e3614" />
        <path d="M24 84l5-9 5 9M66 84l5-11 6 11" stroke="#bfe07a" strokeWidth="3.500" {...line} />
      </>
    ),
  },
} as const satisfies Readonly<Record<string, Look>>;

/** Five more crazy contracts. */
export const NEW_BET_LOOKS = {
  cuckoo: {
    cloth: '#8c4a2a',
    edge: GOLD,
    shape: 'shield',
    picture: (
      <>
        <path d="M28 44h44v38H28z" fill="#e0b070" />
        <path d="M18 48l32-28 32 28-6 6-26-22-26 22z" fill="#4a2410" />
        <circle cx="50" cy="66" r="12" fill={CREAM} />
        <path d="M50 58v8h6" stroke={NIGHT} strokeWidth="3" {...line} />
        <path d="M43 40h14v11H43z" fill="#4a2410" />
        <path d="M46 47c0-9 14-9 14 0z" fill="#5cc0ff" />
        <path d="M60 43l8 2-8 2z" fill={GOLD} />
      </>
    ),
  },
  snowman: {
    cloth: '#3f86c4',
    edge: GOLD,
    shape: 'round',
    picture: (
      <>
        {[dot(20, 34, 3), dot(82, 30, 2.6), dot(76, 60, 3), dot(22, 62, 2.4), dot(30, 18, 2)]}
        <circle cx="50" cy="74" r="20" fill="#fff" />
        <circle cx="50" cy="46" r="14" fill="#fff" />
        <path d="M36 33h28v4H36zM41 18h18v15H41z" fill={NIGHT} />
        <path d="M50 46l15 3-15 3z" fill="#ff8a3d" />
        {[
          dot(45, 42, 2, NIGHT),
          dot(55, 42, 2, NIGHT),
          dot(50, 68, 2.4, NIGHT),
          dot(50, 78, 2.4, NIGHT),
        ]}
        <path d="M38 57q12 7 24 0" stroke="#d8432f" strokeWidth="6" {...line} />
      </>
    ),
  },
  sock: {
    cloth: '#5a3f8c',
    edge: GOLD,
    shape: 'square',
    picture: (
      <>
        <path d="M36 16h24v36l20 14c8 8-2 20-14 16L40 70c-4-3-4-8-4-12z" fill="#fff" />
        <path d="M36 24h24v8H36zM36 40h24v8H36zM40 66l14-10 7 5-14 13z" fill="#e6447f" />
        <path d="M72 62l8 5c7 7 0 17-8 17-4-7-5-15 0-22z" fill="#e6447f" />
        <path d="M20 36q5-12 10-12M18 62q3 10 12 12" stroke={GOLD} strokeWidth="3.500" {...line} />
      </>
    ),
  },
  egg: {
    cloth: '#d9632f',
    edge: GOLD,
    shape: 'triangle',
    picture: (
      <>
        <path d="M50 26c12 0 19 20 19 32s-8 19-19 19-19-7-19-19 7-32 19-32z" fill="#fbeedd" />
        <path d="M57 34c6 7 8 17 7 26" stroke="#fff" strokeWidth="4" {...line} />
        <path d="M30 66h40c0 12-8 18-14 19v5H44v-5c-6-1-14-7-14-19z" fill="#5cc0ff" />
        <path d="M30 66h40v5H30z" fill="#fff" />
      </>
    ),
  },
  bathtub: {
    cloth: '#1f8f86',
    edge: GOLD,
    shape: 'round',
    picture: (
      <>
        <path d="M14 48h72v7H14zM18 55h64c0 20-10 26-18 26H36c-8 0-18-6-18-26z" fill="#fff" />
        <path d="M30 80l-6 9h9zM70 80l6 9h-9z" fill={GOLD} />
        <path d="M76 48V26c0-9-14-9-14 0" stroke={GOLD} strokeWidth="5" {...line} />
        <path d="M30 48c0-9 6-10 10-9 0-10 13-10 13 0 0 3-1 5-3 6l3 3z" fill="#ffd23f" />
        <path d="M53 38l7 2-7 3z" fill="#ff8a3d" />
        {[dot(26, 38, 4), dot(20, 30, 3), dot(34, 28, 3.4), dot(66, 40, 3)]}
      </>
    ),
  },
} as const satisfies Readonly<Record<string, Look>>;
