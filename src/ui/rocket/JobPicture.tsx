import type { ReactNode } from 'react';
import { EUROPA_JOB_LOOKS } from './europaJobs.tsx';
import './jobPicture.css';

/**
 * What a flight is about, drawn as a wide picture. Its middle square also works alone, as the small
 * picture in a list. 300 units wide and 100 high, the square goes from 100 to 200.
 */
const PALE = '#f3f0e6';
const GREY = '#8fa0b8';
const INK = '#0b1a33';
const GOLD = '#ffb71b';
const RED = '#d8432f';
const BLUE = '#24508c';

const stars = (...at: readonly (readonly [number, number, number?])[]) =>
  at.map(([x, y, r = 0.9]) => (
    <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r={r} fill="#fff" />
  ));
const SKY = stars(
  [18, 20],
  [47, 46, 1.3],
  [70, 12],
  [92, 34],
  [117, 14, 1.2],
  [138, 30],
  [186, 12],
  [214, 26, 1.3],
  [239, 48],
  [262, 14],
  [285, 38, 1.1],
);

/** The Earth from close by. Only its upper edge is in the picture. */
const earth = (top: number, sea = '#2f86c9', land = '#4fae6a') => (
  <g transform={`translate(150 ${String(top)})`}>
    <circle cy="262" r="266" fill="#bfe6ff" opacity=".35" />
    <circle cy="262" r="260" fill={sea} />
    <path
      d="M-92 24c12-9 31-8 44-14s24 1 21 8-19 8-21 17-20 12-32 9-22-12-12-20zM22 9c14-4 30-2 39 5s28 5 33 14-14 16-27 13-16-13-29-14-26-14-16-18z"
      fill={land}
    />
    <path
      d="M-60 15c17-5 26 2 39-2M44 21c14-3 25 4 41 1M-14 32c12-4 21 1 33-2"
      stroke="#fff"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
      opacity=".75"
    />
  </g>
);
const wing = (x: number, y: number, width = 24, height = 11) => (
  <g>
    <rect x={x} y={y} width={width} height={height} fill={BLUE} stroke={PALE} strokeWidth="1.3" />
    <path
      d={`M${String(x + width / 3)} ${String(y)}v${String(height)}M${String(x + (width * 2) / 3)} ${String(y)}v${String(height)}`}
      stroke={PALE}
      strokeWidth=".8"
    />
  </g>
);
const satellite = (at: string, body = PALE) => (
  <g transform={at}>
    {wing(-34, -6)}
    {wing(10, -6)}
    <path d="M-10-10h20v20h-20z" fill={body} />
    <path d="M0-10h10v20H0z" fill="#000" opacity=".13" />
    <path d="M-1-18h2v8h-2z" fill={PALE} />
    <circle cy="-19" r="3" fill={GOLD} />
  </g>
);
const parachute = (at: string) => (
  <g transform={at}>
    <path d="M-30 0L0 44 30 0M-10 0L0 44 10 0" stroke={PALE} strokeWidth="1" fill="none" />
    <path
      d="M-32 1C-32-19-17-29 0-29S32-19 32 1c-6-5-15-5-21 0-6-5-16-5-22 0-6-5-15-5-21 0z"
      fill={PALE}
    />
    <path d="M-11 1c0-19 5-30 11-30s11 11 11 30c-6-5-16-5-22 0z" fill={RED} />
  </g>
);
const capsule = (at: string) => (
  <g transform={at}>
    <path d="M-7-14H7l9 23c-9 6-23 6-32 0z" fill={PALE} />
    <path d="M2-14h5l9 23c-3 2-7 4-11 4z" fill="#000" opacity=".13" />
    <path d="M-16 9c9 6 23 6 32 0l-2 5c-8 5-20 5-28 0z" fill="#6b4a35" />
    <circle cy="-2" r="4.500" fill={BLUE} stroke={GREY} strokeWidth="1.500" />
  </g>
);
const flame = (at: string) => (
  <g transform={at}>
    <path d="M0-5c12-3 22 0 32 5-10 5-20 8-32 5z" fill="#ff8a3d" />
    <path d="M0-2.500c7-1.500 12 0 17 2.500-5 2.500-10 4-17 2.500z" fill="#ffe27a" />
  </g>
);
const waves = (x: number, y: number, way: 1 | -1, color = GOLD) => (
  <path
    d={[10, 18, 26]
      .map(
        (r) =>
          `M${String(x + way * r * 0.7)} ${String(y - r * 0.7)}A${String(r)} ${String(r)} 0 0 ${way > 0 ? '1' : '0'} ${String(x + way * r * 0.7)} ${String(y + r * 0.7)}`,
      )
      .join('')}
    stroke={color}
    strokeWidth="3"
    strokeLinecap="round"
    fill="none"
  />
);

/** The crew capsule, larger than the small ones, with whoever looks out of its window. */
const cabin = (at: string, inside: ReactNode) => (
  <g transform={at}>
    <path d="M-11-24H11l19 40c-17 9-43 9-60 0z" fill={PALE} />
    <path d="M3-24h8l19 40c-8 4-18 6.500-28 6.700z" fill="#000" opacity=".13" />
    <path d="M-13-20h26l3 6h-32z" fill={RED} />
    <path d="M-30 16c17 9 43 9 60 0l-4 8c-14 8-38 8-52 0z" fill="#6b4a35" />
    <circle cy="0" r="11.500" fill={GREY} />
    <circle cy="0" r="9.500" fill={INK} />
    {inside}
  </g>
);
/** A face behind the glass. Only the dummy looks in two directions. */
const looksOut = (skin: string, dummy = false) => (
  <>
    <path d="M-8 5c1-3 4-4 8-4s7 1 8 4c-4 6-12 6-16 0z" fill={dummy ? '#c8521f' : PALE} />
    <circle cy="-1.500" r="6" fill={skin} />
    <circle cx="-2.300" cy="-2" r={dummy ? 1.8 : 0.9} fill={dummy ? '#fff' : INK} />
    <circle cx="2.300" cy="-2" r={dummy ? 1.8 : 0.9} fill={dummy ? '#fff' : INK} />
    {dummy && (
      <>
        <circle cx="-1.700" cy="-1.400" r=".9" fill={INK} />
        <circle cx="1.700" cy="-2.600" r=".9" fill={INK} />
      </>
    )}
    <path
      d={dummy ? 'M-2 2h4' : 'M-2.300 1.200q2.300 2 4.600 0'}
      stroke={INK}
      strokeWidth="1"
      strokeLinecap="round"
      fill="none"
    />
  </>
);
const sandbag = (at: string) => (
  <g transform={at}>
    <path d="M-12 20c-4-20 2-30 12-30s16 10 12 30z" fill="#e2cfa0" />
    <path d="M0-10c10 0 16 10 12 30H4c4-12 2-24-4-30z" fill="#000" opacity=".13" />
    <path d="M-13-9h26l-3-4h-20zM-8-13c0-10 16-10 16 0z" fill={RED} />
  </g>
);

/** Mars with a cap of ice. `big` is its radius. */
const mars = (x: number, y: number, big: number) => (
  <g transform={`translate(${String(x)} ${String(y)}) scale(${String(big / 40)})`}>
    <circle r="44" fill="#f0b08a" opacity=".22" />
    <circle r="40" fill="#cf6a3c" />
    <path d="M-30-13c13-8 30-3 42-9s15 1 13 8-22 6-31 12-20-1-24-11z" fill="#a84a2a" />
    <path d="M-21 17c11-6 22 1 33-3s18 2 13 9-20 9-30 7-17-6-16-13z" fill="#a84a2a" />
    <path d="M-15-37c10-4 21-4 30 0-6 6-23 7-30 0z" fill="#fbf1e6" />
  </g>
);
/** The ground of Mars, for whatever stands on it. */
const redGround = (
  <>
    <path d="M0 58l30-12 34 4 26-14 34 6 30 14 44-16 40 6 32-10 30 12v52H0z" fill="#a5492c" />
    <path d="M0 76c60-12 120-2 180-8s90-6 120 0v32H0z" fill="#c96a3f" />
    <path
      d="M22 90c30-5 60-2 82-4M190 84c26-4 50 0 84-3"
      stroke="#a5492c"
      strokeWidth="2.500"
      strokeLinecap="round"
      fill="none"
    />
  </>
);
const wheels = (y: number, r: number, ...at: readonly number[]) =>
  at.map((x) => (
    <g key={x}>
      <circle cx={x} cy={y} r={r} fill="#20242f" />
      <circle cx={x} cy={y} r={r * 0.4} fill={GREY} />
    </g>
  ));

interface Look {
  readonly sky: string;
  readonly art: ReactNode;
}

const LOOKS: Readonly<Record<string, Look>> = {
  ...EUROPA_JOB_LOOKS,
  'mars-orbiter': {
    sky: '#1a1430',
    art: (
      <>
        {SKY}
        {mars(150, 74, 40)}
        <ellipse
          cx="150"
          cy="64"
          rx="74"
          ry="20"
          transform="rotate(-12 150 64)"
          fill="none"
          stroke={GOLD}
          strokeWidth="1.600"
          strokeDasharray="4 4"
        />
        {satellite('translate(166 26) rotate(-12) scale(.9)')}
      </>
    ),
  },
  'mars-lander': {
    sky: '#dc9468',
    art: (
      <>
        {redGround}
        <path d="M132 74l9-12M168 74l-9-12" stroke={PALE} strokeWidth="3" strokeLinecap="round" />
        <path d="M126 75h12M162 75h12" stroke={PALE} strokeWidth="3.500" strokeLinecap="round" />
        <path d="M138 48h24l5 14h-34z" fill={PALE} />
        <path d="M150 48h12l5 14h-17z" fill="#000" opacity=".13" />
        {wing(108, 47, 26, 9)}
        {wing(166, 47, 26, 9)}
        <path d="M150 48V30" stroke={PALE} strokeWidth="2.500" />
        <path d="M143 25h14v8h-14z" fill={PALE} />
        <circle cx="147" cy="29" r="2.200" fill={INK} />
        <circle cx="153" cy="29" r="2.200" fill={INK} />
      </>
    ),
  },
  asteroid: {
    sky: '#111b33',
    art: (
      <>
        {SKY}
        <path d="M84 74l20-20 26-4 22-10 26 9 24 3 20 20 8 32H76z" fill="#6f6a72" />
        <path d="M152 40l26 9 24 3 20 20 8 32h-60c10-20-4-42-18-64z" fill="#000" opacity=".22" />
        <ellipse cx="112" cy="72" rx="9" ry="4.500" fill="#4c4852" />
        <ellipse cx="190" cy="70" rx="7" ry="3.500" fill="#3b3842" />
        <ellipse cx="136" cy="88" rx="11" ry="5" fill="#4c4852" />
        {satellite('translate(152 20) scale(.8)')}
        <path d="M152 28v14" stroke={PALE} strokeWidth="2" />
        <circle cx="152" cy="43" r="3.500" fill={GOLD} />
        <path
          d="M143 38l-5-5M161 38l5-5M140 44l-7-1M164 44l7-1"
          stroke={GREY}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </>
    ),
  },
  'mars-small-rover': {
    sky: '#dc9468',
    art: (
      <>
        {redGround}
        <path
          d="M150 0v18M150 18l-13 16M150 18l13 16"
          stroke={INK}
          strokeWidth="1.400"
          opacity=".7"
          fill="none"
        />
        <g fill="#eee6d6">
          <circle cx="137" cy="46" r="13" />
          <circle cx="163" cy="46" r="13" />
          <circle cx="137" cy="66" r="13" />
          <circle cx="163" cy="66" r="13" />
          <circle cx="150" cy="56" r="15" />
        </g>
        <g fill="none" stroke="#b9a98f" strokeWidth="1.600">
          <path d="M127 42c6 6 14 6 20 0M153 42c6 6 14 6 20 0M127 70c6-6 14-6 20 0M153 70c6-6 14-6 20 0M140 52c6 6 14 6 20 0" />
        </g>
        <path
          d="M112 84q8 5 16 0M172 84q8 5 16 0"
          stroke="#a5492c"
          strokeWidth="2.500"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  'mars-rover': {
    sky: '#dc9468',
    art: (
      <>
        {redGround}
        <path d="M122 72l12-12h32l14 12M150 60v12" stroke="#20242f" strokeWidth="3" fill="none" />
        <path d="M124 44h52l6 16h-64z" fill={PALE} />
        <path d="M152 44h24l6 16h-28z" fill="#000" opacity=".13" />
        <path d="M112 38l16 4v9l-18-3z" fill={GREY} />
        <path d="M166 44V22" stroke={PALE} strokeWidth="3" />
        <path d="M157 14h20v10h-20z" fill={PALE} />
        <circle cx="172" cy="19" r="2.600" fill={INK} />
        <circle cx="164" cy="19" r="2" fill={INK} />
        <path
          d="M180 54l12-8 6 12"
          stroke={GREY}
          strokeWidth="2.500"
          strokeLinejoin="round"
          fill="none"
        />
        {wheels(74, 8, 122, 150, 179)}
      </>
    ),
  },
  'dummy-first': {
    sky: '#1e4a63',
    art: (
      <>
        {SKY}
        {earth(80)}
        {cabin('translate(150 44) rotate(-6) scale(1.15)', looksOut('#d8a768', true))}
      </>
    ),
  },
  'first-human': {
    sky: '#101a3a',
    art: (
      <>
        {SKY}
        <circle cx="224" cy="78" r="30" fill="#ffe27a" opacity=".25" />
        <circle cx="224" cy="78" r="17" fill="#ffe27a" />
        {earth(78)}
        {cabin('translate(150 42) rotate(8) scale(1.15)', looksOut('#e8b98c'))}
      </>
    ),
  },
  'escape-test': {
    sky: '#3a8fd6',
    art: (
      <>
        <path d="M0 80h300v20H0z" fill="#24508c" />
        <path d="M0 80h132v20H0z" fill="#4fae6a" />
        <path d="M104 74h28v10h-28z" fill={GREY} />
        <path
          d="M120 72c2-14 8-26 20-36"
          stroke="#fff"
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
          opacity=".8"
        />
        <g transform="translate(158 34) rotate(32) scale(.62)">
          <path d="M-9-24L0-40 9-24M-4-32h8" stroke={RED} strokeWidth="2.500" fill="none" />
          <path d="M-3.500-40v-18l3.500-7 3.500 7v18z" fill={PALE} />
          <path d="M-4-40l-6 13 5-3zM4-40l6 13-5-3z" fill="#ffe27a" />
          <path d="M-11-24H11l19 40c-17 9-43 9-60 0z" fill={PALE} />
          <path d="M3-24h8l19 40c-8 4-18 6.500-28 6.700z" fill="#000" opacity=".13" />
          <path d="M-30 16c17 9 43 9 60 0l-4 8c-14 8-38 8-52 0z" fill="#6b4a35" />
          <circle r="9" fill={INK} />
        </g>
      </>
    ),
  },
  'dummy-three': {
    sky: '#5b4327',
    art: (
      <>
        {SKY}
        {earth(84)}
        {sandbag('translate(116 62)')}
        {sandbag('translate(184 62)')}
        {cabin('translate(150 40)', looksOut('#d8a768', true))}
      </>
    ),
  },
  'week-above': {
    sky: '#17305c',
    art: (
      <>
        {SKY}
        {earth(80)}
        <g transform="translate(150 44) rotate(-4) scale(1.3)">
          <path d="M-11-24H11l19 40c-17 9-43 9-60 0z" fill={PALE} />
          <path d="M3-24h8l19 40c-8 4-18 6.500-28 6.700z" fill="#000" opacity=".13" />
          <path d="M-13-20h26l3 6h-32z" fill={GOLD} />
          <path d="M-30 16c17 9 43 9 60 0l-4 8c-14 8-38 8-52 0z" fill="#6b4a35" />
          {(['#8a5a3a', '#f2cda4', '#e8b98c'] as const).map((skin, i) => (
            <g key={skin} transform={`translate(${String(i * 15 - 15)} ${i === 1 ? '1' : '3'})`}>
              <g transform="scale(.62)">
                <circle r="11.500" fill={GREY} />
                <circle r="9.500" fill={INK} />
                {looksOut(skin)}
              </g>
            </g>
          ))}
        </g>
      </>
    ),
  },
  groceries: {
    sky: '#1e4a63',
    art: (
      <>
        {SKY}
        {earth(78)}
        <path d="M122 38h56l-6 40h-44z" fill="#c98f4e" />
        <path d="M150 38h28l-6 40h-22z" fill="#000" opacity=".14" />
        <path d="M118 34h64v7h-64z" fill="#e0ad6b" />
        <path d="M128 34l4-24 9 1-3 23z" fill="#f2d7ac" />
        <path d="M131 14l8 1M130 20l8 1" stroke="#b56a00" strokeWidth="1.500" />
        <path d="M145 34c-3-9 0-15 6-15s9 6 6 15z" fill="#4fae6a" />
        <path
          d="M151 19c-1-5 2-8 6-9M151 19c0-5-3-7-6-8"
          stroke="#2c7a48"
          strokeWidth="2.500"
          fill="none"
        />
        <path d="M161 18h11v16h-11z" fill={RED} />
        <path d="M161 23h11v6h-11z" fill={PALE} />
        <ellipse cx="166.500" cy="18" rx="5.500" ry="1.800" fill={GREY} />
        <circle cx="150" cy="58" r="9" fill={PALE} />
        <path d="M144 57h12M145 61c2 3 8 3 10 0" stroke={INK} strokeWidth="1.800" fill="none" />
      </>
    ),
  },
  'moon-robot': {
    sky: '#0b1026',
    art: (
      <>
        {SKY}
        <circle cx="206" cy="24" r="9" fill="#2f86c9" />
        <path d="M200 21c3-3 7-2 8 0s4 2 3 5-5 3-8 2-5-4-3-7z" fill="#4fae6a" />
        <path d="M0 80c60-14 240-14 300 0v20H0z" fill="#cfd3dc" />
        <path d="M150 69.500c60 0 120 4 150 10.500v20H150z" fill="#9da5b7" opacity=".4" />
        <ellipse cx="62" cy="88" rx="20" ry="4" fill="#9da5b7" />
        <ellipse cx="236" cy="91" rx="16" ry="3.500" fill="#7f889d" />
        <path
          d="M134 56l-14 22M166 56l14 22M114 79h12M174 79h12"
          stroke={PALE}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M128 42h44l4 18h-52z" fill={GOLD} />
        <path d="M150 42h22l4 18h-26z" fill="#b56a00" opacity=".45" />
        <path
          d="M108 36l38-6 1 6-38 6zM192 36l-38-6-1 6 38 6z"
          fill={BLUE}
          stroke={PALE}
          strokeWidth="1.300"
        />
        <path d="M138 30h24v12h-24z" fill={PALE} />
        <path d="M150 30v-9" stroke={PALE} strokeWidth="2.500" />
        <path d="M141 14c4 9 14 9 18 0z" fill={PALE} />
        <path d="M144 60h12l3 7h-18z" fill="#5a6475" />
        <g transform="translate(196 78)">
          <path d="M-9-10H9v6H-9z" fill={PALE} />
          <path d="M4-10v-7h5v4" stroke={PALE} strokeWidth="2" fill="none" />
          <circle cx="-7" cy="-1" r="3.500" fill={INK} />
          <circle cx="0" cy="-1" r="3.500" fill={INK} />
          <circle cx="7" cy="-1" r="3.500" fill={INK} />
        </g>
      </>
    ),
  },
  test: {
    sky: '#3a8fd6',
    art: (
      <>
        <path d="M0 78c40-16 72-6 110-10s120-14 190 4v28H0z" fill="#4fae6a" />
        <path
          d="M148 74c-3-20 2-32 10-46"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
          opacity=".8"
        />
        <g transform="translate(160 26) rotate(24)">
          <path d="M-5 2l-5 7v4l5-3zM5 2l5 7v4l-5-3z" fill={RED} />
          <path d="M-5 10v-22c0-6 3-9 5-11 2 2 5 5 5 11v22z" fill={PALE} />
          <path d="M-5-12c0-6 3-9 5-11 2 2 5 5 5 11z" fill={RED} />
        </g>
        <path
          d="M52 30c8-9 20-6 23 1 9-3 16 9 6 12H50c-9-2-7-13 2-13zM222 44c6-7 16-5 18 1 8-2 13 7 5 10h-25c-8-2-5-11 2-11z"
          fill="#fff"
          opacity=".85"
        />
      </>
    ),
  },
  'weather-balloon': {
    sky: '#17305c',
    art: (
      <>
        {SKY}
        {earth(74)}
        <path
          d="M150 8c12 0 20 9 20 19 0 9-9 17-15 23h-10c-6-6-15-14-15-23 0-10 8-19 20-19z"
          fill={PALE}
        />
        <path d="M150 8c12 0 20 9 20 19 0 9-9 17-15 23h-5z" fill="#000" opacity=".1" />
        <path d="M145 50l2 12M155 50l-2 12" stroke={PALE} strokeWidth="1" />
        <path d="M142 62h16v12h-16z" fill={GOLD} />
        <path d="M146 65h8v6h-8z" fill={INK} />
        <path d="M130.500 24h39c1 3 .5 6-.5 9h-38c-1-3-1.500-6-.5-9z" fill={RED} />
      </>
    ),
  },
  'first-orbit': {
    sky: '#0f2a52',
    art: (
      <>
        {SKY}
        {earth(70)}
        <path
          d="M118 34L104 22M118 46L102 54M182 34l14-12M182 46l16 8"
          stroke={PALE}
          strokeWidth="2"
          strokeLinecap="round"
          transform="translate(0 2)"
        />
        <circle cx="150" cy="42" r="19" fill={PALE} />
        <path d="M150 23a19 19 0 010 38z" fill="#000" opacity=".13" />
        <path d="M131 42h38" stroke={GREY} strokeWidth="2" />
        <path d="M143 50V35l14-3v14" stroke={INK} strokeWidth="2.500" fill="none" />
        <circle cx="140" cy="50" r="3.500" fill={INK} />
        <circle cx="154" cy="46" r="3.500" fill={INK} />
        {waves(192, 42, 1)}
        {waves(108, 42, -1)}
      </>
    ),
  },
  'shared-ride': {
    sky: '#2b3f66',
    art: (
      <>
        {SKY}
        <path d="M138 8h24v84h-24z" fill={GREY} />
        <path d="M150 8h12v84h-12z" fill="#000" opacity=".14" />
        <path d="M107 36h28v28h-28z" fill={RED} />
        <path d="M165 36h28v28h-28z" fill="#4fae6a" />
        <path d="M136 34h28v32h-28z" fill={GOLD} />
        <circle cx="150" cy="50" r="7" fill={INK} />
        <path d="M112 44h18M112 50h18M112 56h10" stroke={PALE} strokeWidth="2.500" />
        <path d="M179 42v16M171 50h16" stroke={PALE} strokeWidth="3" />
        <path d="M121 36V24M179 36V26" stroke={PALE} strokeWidth="2" />
        <circle cx="121" cy="23" r="2.500" fill={GOLD} />
        <circle cx="179" cy="25" r="2.500" fill={GOLD} />
      </>
    ),
  },
  'there-and-back': {
    sky: '#59b2e6',
    art: (
      <>
        <circle cx="236" cy="24" r="12" fill="#fff3c4" />
        <path
          d="M30 34c8-9 20-6 23 1 9-3 16 9 6 12H28c-9-2-7-13 2-13zM232 50c6-7 16-5 18 1 8-2 13 7 5 10h-25c-8-2-5-11 2-11z"
          fill="#fff"
          opacity=".9"
        />
        <path d="M0 82h300v18H0z" fill="#1f6fae" />
        <path
          d="M14 88h22M60 93h30M108 88h16M182 90h28M232 95h26M264 87h22"
          stroke="#8fd0f5"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <g transform="rotate(7 150 40)">
          {parachute('translate(150 34) scale(.86)')}
          {capsule('translate(150 77) scale(.72)')}
        </g>
        <path d="M66 82l5 7h24l6-7z" fill={RED} />
        <path d="M80 82V66l12 13z" fill={PALE} />
      </>
    ),
  },
  'polar-weather': {
    sky: '#122b57',
    art: (
      <>
        {SKY}
        <circle cx="150" cy="53" r="37" fill="#2f86c9" />
        <path
          d="M131 21c12-7 28-6 38 0-5 7-10 4-17 8-7-3-14 0-21-8zM129 83c12-6 31-6 42 0-13 8-29 8-42 0z"
          fill="#fff"
        />
        <path
          d="M121 44c8-5 17-2 19 5s-6 9-6 16-9 6-14-1-6-16 1-20zM163 40c7-1 16 4 18 11s-7 7-11 4-13-13-7-15z"
          fill="#4fae6a"
        />
        <path
          d="M133 64c7-4 12 2 19-1M150 70c6-3 10 1 16-1M140 38c5-3 9 1 14-1"
          stroke="#fff"
          strokeWidth="2.500"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse
          cx="150"
          cy="53"
          rx="17"
          ry="47"
          fill="none"
          stroke={GOLD}
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        {satellite('translate(166 32) rotate(20) scale(.5)')}
      </>
    ),
  },
  'lost-satellite': {
    sky: '#1b2350',
    art: (
      <>
        {SKY}
        {earth(80, '#2a6ea8', '#3f8f5b')}
        <path
          d="M62 24c30 8 48 20 66 30"
          stroke={PALE}
          strokeWidth="2"
          strokeDasharray="3 5"
          strokeLinecap="round"
          fill="none"
          opacity=".6"
        />
        {satellite('translate(138 48) rotate(-20) scale(.78)', GREY)}
        <path
          d="M157 45c5-7 8-5 10-1M157 53c6 5 9 3 10 0"
          stroke={GOLD}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M166 39h20l5 5v12l-5 5h-20z" fill={GOLD} />
        <path d="M166 50h25v6l-5 5h-20z" fill="#000" opacity=".15" />
        <circle cx="177" cy="49" r="4.500" fill={INK} />
        {flame('translate(192 50)')}
        <path
          d="M134 14l5-7 5 7M139 8v14"
          stroke="#5ed08d"
          strokeWidth="3.500"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </>
    ),
  },
  sweeping: {
    sky: '#17305c',
    art: (
      <>
        {SKY}
        {earth(82)}
        <path
          d="M196 26l-34-12c-15 6-23 18-24 32 6 13 17 22 32 24l26-26z"
          fill={PALE}
          opacity=".12"
        />
        <path
          d="M196 27c-18-3-28-8-34-13-15 6-23 18-24 32 6 13 17 22 32 24 6-8 15-18 26-26M147 25l49 7M138 46l58-10M152 60l44-22"
          stroke={PALE}
          strokeWidth="1.600"
          fill="none"
        />
        <path d="M194 20h22v26h-22z" fill={GOLD} />
        <path d="M205 20h11v26h-11z" fill="#000" opacity=".14" />
        {wing(217, 27, 26, 12)}
        <g transform="translate(156 43) rotate(-32)">
          <path d="M-14-8h23c6 2 9 5 9 8s-3 6-9 8h-23z" fill={GREY} />
          <path d="M-14-8h6V8h-6z" fill={RED} />
          <path d="M-14-5l-7-3V8l7-3z" fill="#5a6475" />
        </g>
        <path d="M76 40l7-4 5 6-6 5zM102 62l5-1 2 5-6 1zM58 60l3-4 4 3-3 4z" fill={GREY} />
      </>
    ),
  },
  'the-eye': {
    sky: '#251d4d',
    art: (
      <>
        {SKY}
        <path
          d="M225 40c14-11 34-6 37 6s-16 17-27 12-7-15 3-15"
          stroke="#b99cf0"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
          opacity=".8"
        />
        <g transform="rotate(-14 150 50)">
          {wing(132, 71, 30, 13)}
          {wing(132, 14, 30, 13)}
          <path d="M106 33h28v33h-28z" fill={PALE} />
          <path d="M138 31h26v37h-26z" fill={GREY} />
          <path d="M168 29h22v41h-22z" fill={PALE} />
          <path
            d="M106 52h28v14h-28zM138 52h26v16h-26zM168 52h22v18h-22z"
            fill="#000"
            opacity=".13"
          />
          <ellipse cx="190" cy="49.500" rx="7" ry="20.500" fill={INK} />
          <ellipse cx="191" cy="49.500" rx="4" ry="13" fill="#6cc3f5" />
          <path d="M135 40v18M165 40v18" stroke={GOLD} strokeWidth="2.500" strokeDasharray="3 3" />
        </g>
      </>
    ),
  },
  'far-watcher': {
    sky: '#0b1a33',
    art: (
      <>
        {SKY}
        <circle cx="112" cy="72" r="17" fill="#2f86c9" />
        <path
          d="M102 66c5-4 11-2 12 2s-5 5-6 9-9-1-9-5 1-5 3-6zM118 74c4-1 8 1 7 5s-5 4-7 2-3-6 0-7z"
          fill="#4fae6a"
        />
        <path
          d="M112 72m-27 0C76 36 128 4 190 22"
          stroke={GOLD}
          strokeWidth="2"
          strokeDasharray="5 5"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M125 60l49-28-37 41z" fill="#6cc3f5" opacity=".22" />
        {satellite('translate(180 30) rotate(-24) scale(.62)')}
      </>
    ),
  },
  station: {
    sky: '#12264a',
    art: (
      <>
        {SKY}
        {earth(80)}
        {wing(62, 27, 46, 17)}
        {wing(192, 27, 46, 17)}
        <path d="M106 34h88v4h-88z" fill={GREY} />
        <path d="M122 22h50c7 0 11 6 11 14s-4 14-11 14h-50c-5-3-7-8-7-14s2-11 7-14z" fill={PALE} />
        <path d="M115 38h68c-1 7-5 12-11 12h-50c-4-2-6-7-7-12z" fill="#000" opacity=".13" />
        <path d="M133 22h6v28h-6z" fill={RED} />
        <circle cx="156" cy="35" r="8" fill={BLUE} stroke={GOLD} strokeWidth="2.500" />
        <path
          d="M151 33a6 6 0 016-4"
          stroke="#fff"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path d="M107 29h8v15h-8zM183 29h7v15h-7z" fill={GREY} />
      </>
    ),
  },
  docking: {
    sky: '#12264a',
    art: (
      <>
        {SKY}
        {earth(86)}
        <path d="M40 24h72c9 0 14 9 14 20s-5 20-14 20H40z" fill={PALE} />
        <path d="M40 46h86c-1 10-6 18-14 18H40z" fill="#000" opacity=".13" />
        <path d="M96 24h8v40h-8z" fill={RED} />
        <circle cx="74" cy="42" r="10" fill={BLUE} stroke={GOLD} strokeWidth="3" />
        <path d="M126 34h9v20h-9z" fill={GREY} />
        <path d="M140 44h20" stroke="#5ed08d" strokeWidth="2.500" strokeDasharray="4 4" />
        <path d="M165 34h9v20h-9z" fill={GREY} />
        <path d="M174 29h30l9 7v16l-9 7h-30z" fill={GOLD} />
        <path d="M174 45h39v7l-9 7h-30z" fill="#000" opacity=".15" />
        <circle cx="131" cy="28" r="3.500" fill="#5ed08d" />
        <circle cx="169" cy="28" r="3.500" fill="#5ed08d" />
        {wing(182, 62, 14, 22)}
        {wing(182, 4, 14, 22)}
      </>
    ),
  },
  craft: {
    sky: '#17305c',
    art: (
      <>
        {SKY}
        {earth(76)}
        {satellite('translate(150 44) rotate(-10) scale(1.2)')}
        <path
          d="M143 41l5 6 10-11"
          transform="rotate(-10 150 44)"
          stroke="#2c9a63"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </>
    ),
  },
};

/** Flights to the own station look like the ones that the player knows. */
function likeStation(job: string): string {
  if (job.startsWith('module-')) return 'station';
  if (job === 'station-supplies') return 'groceries';
  return job.startsWith('station-') ? 'week-above' : 'craft';
}

/** `small` shows only the middle of it. */
export function JobPicture({ job, small = false }: { job: string; small?: boolean }) {
  const { sky, art } = LOOKS[job] ?? LOOKS[likeStation(job)] ?? (LOOKS['craft'] as Look);
  return (
    <svg
      viewBox={small ? '100 0 100 100' : '0 0 300 100'}
      className="job-picture"
      data-small={small || undefined}
      aria-hidden="true"
    >
      <path d="M0 0h300v100H0z" fill={sky} />
      {art}
    </svg>
  );
}
