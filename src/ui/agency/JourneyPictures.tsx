import { type ReactNode, useId } from 'react';
import type { ChapterGoal, ChapterInfo } from '../../data/company/chapters.ts';
import type { Unlock } from '../../game/company/journey.ts';
import type { Treat } from '../../text/journey.ts';
import { EUROPA_PICTURES } from './europaPictures.tsx';

/** Jobs for the own rocket that are no goal. */
type JobPicture = 'song' | 'poles' | 'rescue' | 'sweeping' | 'telescope' | 'far';

/** Everything on the way to Europa that has a patch of its own. */
export type PictureName = JobPicture | ChapterInfo['key'] | ChapterGoal | Treat | Unlock;

interface Picture {
  readonly cloth: string;
  /** Sewn onto the cloth, 100 units wide. The edge of the patch covers the last 7. */
  readonly art: ReactNode;
}

const PALE = '#f3f0e6';
const INK = '#0b1a33';
const GOLD = '#ffb71b';
const RED = '#d8432f';

const stars = (...at: readonly (readonly [number, number, number?])[]) =>
  at.map(([x, y, r = 1.6]) => (
    <path
      key={`${String(x)} ${String(y)}`}
      transform={`translate(${String(x)} ${String(y)}) scale(${String(r)})`}
      d="M0-2.400L.7-.7 2.400 0 .7.7 0 2.400-.7.7-2.400 0-.7-.7z"
      fill="#fff"
    />
  ));

/** A satellite with its middle at the origin. */
const craft = (at: string, body = PALE) => (
  <g transform={at}>
    <path d="M-20-5h13V5h-13zM7-5h13V5H7z" fill="#24508c" stroke={PALE} strokeWidth="1.500" />
    <path d="M-13.500-5V5M13.500-5V5" stroke={PALE} strokeWidth="1" />
    <path d="M-7-8H7V8H-7z" fill={body} />
    <path d="M0-8h7V8H0z" fill="#000" opacity=".12" />
    <path d="M-1-15h2v7h-2z" fill={PALE} />
    <circle cy="-15" r="2.500" fill={GOLD} />
  </g>
);

/** The agency's own rocket, its foot at the origin, 60 high. */
const rocket = (at: string) => (
  <g transform={at}>
    <path d="M-8-10l-7 9v5l7-4zM8-10l7 9v5l-7-4z" fill={RED} />
    <path d="M-8 0v-42C-8-52-3-58 0-61c3 3 8 9 8 19V0z" fill={PALE} />
    <path d="M0-61c3 3 8 9 8 19V0H0z" fill="#000" opacity=".14" />
    <path d="M-7.800-44C-7-53-3-58 0-61c3 3 7 8 7.800 17z" fill={RED} />
    <path d="M-8-20H8v5H-8z" fill={GOLD} />
    <circle cy="-33" r="4" fill="#24508c" />
    <path d="M-5 0H5l2 4H-7z" fill="#5a6475" />
  </g>
);
const flame = (at: string) => (
  <g transform={at}>
    <path d="M-7 0c-3 9 2 14 7 24 5-10 10-15 7-24z" fill="#ff8a3d" />
    <path d="M-3.500 0c-1.500 5 1 8 3.500 14 2.500-6 5-9 3.500-14z" fill="#ffe27a" />
  </g>
);

const earth = (
  <>
    <circle cx="50" cy="122" r="58" fill="#2f86c9" />
    <path d="M24 80c8-6 18-5 23-1s13 1 14 6-9 6-14 9-18 5-23 0-5-10 0-14z" fill="#4fae6a" />
  </>
);

/** A face behind the glass of a helmet. */
const helmet = (at: string, skin: string, hair: string) => (
  <g transform={at}>
    <path d="M-15 16c0-9 6-13 15-13s15 4 15 13v8h-30z" fill={PALE} />
    <path d="M-4 13h8v5h-8z" fill={RED} />
    <circle cy="-6" r="14" fill={PALE} />
    <circle cy="-6" r="10.500" fill={INK} />
    <circle cy="-4.500" r="7.500" fill={skin} />
    <path
      d="M-7.500-5c0-6 4-8.500 7.500-8.500S7.500-11 7.500-5c-4-1-5-3-6-5-2 3-5 4-9 5z"
      fill={hair}
    />
    <path d="M-2.600-1.500q2.600 2.400 5.200 0" stroke={INK} strokeWidth="1.300" fill="none" />
    <circle cx="-2.800" cy="-4" r=".9" fill={INK} />
    <circle cx="2.800" cy="-4" r=".9" fill={INK} />
  </g>
);

const PICTURES: Readonly<Record<PictureName, Picture>> = {
  // The goals of chapter 3.
  crew: {
    cloth: '#2f7f86',
    art: (
      <>
        {stars([20, 26], [50, 14, 1.8], [80, 26, 1.3])}
        {helmet('translate(27 60) scale(1.050)', '#8a5a3c', '#2a1c16')}
        {helmet('translate(73 60) scale(1.050)', '#f0c39a', '#c8742c')}
        {helmet('translate(50 54) scale(1.250)', '#d99e6c', '#3a2a20')}
        <path d="M14 82h72v14H14z" fill={GOLD} />
        <path d="M14 82h72v4H14z" fill="#fff" opacity=".3" />
      </>
    ),
  },
  'first-human': {
    cloth: '#23407a',
    art: (
      <>
        {stars([22, 24, 1.8], [80, 20, 1.3], [84, 60, 1.4], [16, 56])}
        {earth}
        <path d="M37 22h26l15 40c-14 9-42 9-56 0z" fill={PALE} />
        <path d="M50 22h13l15 40c-7 5-18 7-28 7z" fill="#000" opacity=".12" />
        <path d="M22 60c14 9 42 9 56 0l-3 9c-13 7-37 7-50 0z" fill="#6b4a35" />
        <circle cx="50" cy="46" r="14" fill={GOLD} />
        <circle cx="50" cy="46" r="11.500" fill={INK} />
        <circle cx="50" cy="48" r="7.500" fill="#d99e6c" />
        <path
          d="M42.500 47c0-7 4-8.500 7.500-8.500s7.500 2 7.500 8.500c-6-1-9-3-9-5-1 3-3 4-6 5z"
          fill="#3a2a20"
        />
        <path d="M47.300 51q2.700 2.400 5.400 0" stroke={INK} strokeWidth="1.400" fill="none" />
      </>
    ),
  },
  'rocket-lands': {
    cloth: '#d1662d',
    art: (
      <>
        <path d="M4 78c20-8 72-8 92 0v18H4z" fill="#3f8f5b" />
        <ellipse cx="50" cy="83" rx="33" ry="8" fill="#5a6475" />
        <ellipse cx="50" cy="83" rx="24" ry="5.500" fill="none" stroke={PALE} strokeWidth="2" />
        <path d="M41 14h18v52H41z" fill={PALE} />
        <path d="M50 14h9v52h-9z" fill="#000" opacity=".14" />
        <path d="M41 42h18v24H41z" fill="#2a2f3a" />
        <path d="M41 42l4 6 4-5 5 7 5-6v-2z" fill="#2a2f3a" />
        <path d="M41 14h18v5H41z" fill={RED} />
        <path d="M34 20h7v5h-7zM59 20h7v5h-7z" fill={INK} />
        <path
          d="M42 60L26 80M58 60l16 20M22 80h9M69 80h9"
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        {flame('translate(50 67) scale(.62)')}
      </>
    ),
  },
  'moon-robot': {
    cloth: '#2a2350',
    art: (
      <>
        {stars([20, 40, 1.3], [44, 16], [86, 42, 1.5])}
        <circle cx="26" cy="24" r="8" fill="#2f86c9" />
        <path d="M20 21c3-3 7-2 8 0s4 2 3 5-5 3-8 2-5-4-3-7z" fill="#4fae6a" />
        <path d="M4 74c26-9 66-9 92 0v22H4z" fill="#cfd3dc" />
        <ellipse cx="24" cy="85" rx="9" ry="3" fill="#9da5b7" />
        <ellipse cx="76" cy="88" rx="8" ry="2.600" fill="#9da5b7" />
        <path d="M34 50h32v12H34z" fill={GOLD} />
        <path d="M50 50h16v12H50z" fill="#b56a00" opacity=".45" />
        <path d="M22 41l36-7 1.500 6-36 7z" fill="#24508c" stroke={PALE} strokeWidth="1.500" />
        <path d="M60 50V28" stroke={PALE} strokeWidth="3" />
        <path d="M53 21h15v10H53z" fill={PALE} />
        <circle cx="57.500" cy="26" r="2.600" fill={INK} />
        <circle cx="64" cy="26" r="2.600" fill={INK} />
        {[36, 50, 64].map((x) => (
          <g key={x}>
            <circle cx={x} cy="68" r="7.500" fill={INK} />
            <circle cx={x} cy="68" r="2.800" fill="#9aa5b5" />
          </g>
        ))}
      </>
    ),
  },
  'moon-landing': {
    cloth: '#101c40',
    art: (
      <>
        {stars([18, 30, 1.5], [36, 16], [62, 14, 1.2], [84, 44])}
        <circle cx="78" cy="24" r="8" fill="#2f86c9" />
        <path d="M72 21c3-3 7-2 8 0s4 2 3 5-5 3-8 2-5-4-3-7z" fill="#4fae6a" />
        <path d="M4 76c26-9 66-9 92 0v20H4z" fill="#cfd3dc" />
        <ellipse cx="78" cy="87" rx="9" ry="3" fill="#9da5b7" />
        <path d="M66 78V38" stroke="#9aa5b5" strokeWidth="2.600" strokeLinecap="round" />
        <path d="M66 38h20v14H66z" fill={RED} />
        <path d="M66 43h20v4H66z" fill={GOLD} />
        <path d="M27 44h12v18H27z" fill="#9aa5b5" />
        <path d="M33 42h16c4 0 6 3 6 7v14H33z" fill={PALE} />
        <path d="M35 62h7v16h-9zM46 62h7l2 16h-9z" fill={PALE} />
        <path d="M54 48l12 1" stroke={PALE} strokeWidth="6" strokeLinecap="round" />
        <circle cx="43" cy="33" r="12" fill={PALE} />
        <path d="M38 27c6-3 15-1 16 6s-8 9-14 6-6-10-2-12z" fill={GOLD} />
        <path d="M42 29c3-1 6 0 8 2" stroke="#fff" strokeWidth="1.800" fill="none" />
      </>
    ),
  },
  // The jobs of chapter 2.
  song: {
    cloth: '#2a6f8e',
    art: (
      <>
        {earth}
        {craft('translate(44 42) rotate(-12) scale(.95)')}
        <g fill={GOLD} stroke={GOLD} strokeWidth="2.600" strokeLinecap="round">
          <path d="M70 34V20l10-3v13" fill="none" />
          <circle cx="67.500" cy="34.500" r="2.600" />
          <circle cx="77.500" cy="30.500" r="2.600" />
          <path d="M22 24V14" fill="none" />
          <circle cx="19.500" cy="24.500" r="2.600" />
        </g>
      </>
    ),
  },
  poles: {
    cloth: '#23407a',
    art: (
      <>
        {stars([20, 30, 1.6], [80, 24, 1.3], [82, 74, 1.4])}
        <circle cx="50" cy="52" r="26" fill="#2f86c9" />
        <path
          d="M34 32a26 26 0 0132 0q-6 7-16 5t-16-5zM36 74q14-8 28 0a26 26 0 01-28 0z"
          fill="#fff"
        />
        <path d="M34 48c6-6 14-4 17 1s8 3 6 8-9 6-14 5-12-9-9-14z" fill="#4fae6a" />
        <ellipse
          cx="50"
          cy="52"
          rx="11"
          ry="38"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.200"
          strokeDasharray="60 14 90"
        />
        {craft('translate(60 34) rotate(68) scale(.5)', GOLD)}
      </>
    ),
  },
  rescue: {
    cloth: '#1f5f6e',
    art: (
      <>
        {earth}
        {/* It sinks towards the air, and somebody has got hold of it. */}
        {craft('translate(35 53) rotate(24) scale(.85)', '#b7c0cb')}
        <path d="M48 45l9-7" stroke={PALE} strokeWidth="4" strokeLinecap="round" />
        <path
          d="M52 36l-6 8M58 44l-9 3"
          stroke={PALE}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <g transform="translate(69 29) rotate(-38)">
          <path d="M-12-8h22V8h-22z" fill={GOLD} />
          <path d="M-12 1h22v7h-22z" fill="#d18e00" />
          <path d="M10-5l6-3V8l-6-3z" fill="#5a6475" />
        </g>
        <path
          d="M24 34V22M19 27l5-6 5 6"
          stroke={GOLD}
          strokeWidth="3.500"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  sweeping: {
    cloth: '#4a3568',
    art: (
      <>
        {stars([26, 20, 1.4], [82, 56, 1.3])}
        {earth}
        {/* An old rocket stage goes into the net. */}
        <g transform="translate(62 38) rotate(32)">
          <path d="M-9-17H9v30H-9z" fill="#b7c0cb" />
          <path d="M2-17h7v30H2z" fill="#8b96a5" />
          <path d="M-9-8H9v4H-9z" fill={RED} />
          <path d="M-5 13H5l4 8H-9z" fill="#4a5466" />
        </g>
        <path
          d="M36 24c-6 16 4 40 26 46M36 24c16-14 44-8 50 14M46 18c-4 20 6 40 30 44M60 14c0 16 6 30 24 36M34 40c14-10 36-14 50-6M42 56c10-12 26-18 42-14"
          fill="none"
          stroke={GOLD}
          strokeWidth="1.800"
        />
        <path d="M36 40L20 50" stroke={PALE} strokeWidth="2.200" />
        <path d="M10 46h12v10H10z" fill={PALE} />
      </>
    ),
  },
  telescope: {
    cloth: '#16254f',
    art: (
      <>
        {stars([74, 18, 2.6], [86, 34, 1.5], [60, 12, 1.3], [22, 26, 1.2])}
        {earth}
        <g transform="translate(48 46) rotate(-34)">
          <path d="M-24-9h14V9h-14zM-8-10H8v20H-8zM10-11h18v22H10z" fill={PALE} />
          <path d="M-24 2h14v7h-14zM-8 2H8v8H-8zM10 2h18v9H10z" fill="#c2cad6" />
          <path d="M28-11l7-6v3l-7 25z" fill="#5a6475" />
          <path d="M-10-7h2V7h-2zM8-7h2V7H8z" fill={GOLD} />
          <path
            d="M-6-26H6v14H-6zM-6 12H6v14H-6z"
            fill="#24508c"
            stroke={PALE}
            strokeWidth="1.500"
          />
        </g>
      </>
    ),
  },
  far: {
    cloth: '#262a55',
    art: (
      <>
        {stars([20, 68, 1.4], [84, 72, 1.6], [16, 24, 1.2])}
        <circle cx="36" cy="60" r="12" fill="#2f86c9" />
        <path d="M29 56c4-5 9-3 11 0s3 5 0 7-10 1-11-7z" fill="#4fae6a" />
        <path
          d="M36 46c18-14 34-18 42-10 6 8-12 38-42 40"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.200"
          strokeDasharray="5 4"
        />
        {craft('translate(76 32) rotate(20) scale(.68)')}
      </>
    ),
  },
  // The goals of chapter 2.
  'launch-pad': {
    cloth: '#2a7f98',
    art: (
      <>
        <circle cx="26" cy="52" r="13" fill="#ffd98a" />
        <path d="M0 58h100v12H0z" fill="#1c5b78" />
        <path d="M14 62h9M30 65h8M12 67h6" stroke="#ffd98a" strokeWidth="1.300" />
        <path d="M0 69c20-4 70-4 100 0v31H0z" fill="#4fae6a" />
        <path d="M20 73h62l8 9H12z" fill="#aab3c0" />
        <path d="M12 82h78v5H12z" fill="#77818f" />
        {/* The tower holds the rocket until it may go. */}
        <path d="M68 16v58M79 16v58" stroke={RED} strokeWidth="2.800" />
        <path
          d="M68 18l11 11-11 11 11 11-11 11 11 11M68 16h11"
          stroke={RED}
          strokeWidth="1.800"
          fill="none"
        />
        <path d="M73.500 16V8" stroke={PALE} strokeWidth="1.400" />
        <path d="M54 33h14v3.500H54zM54 53h14v3.500H54z" fill={RED} />
        {rocket('translate(48 73) scale(.95)')}
        <path
          d="M24 82c0-7 8-9 12-5 3-4 9-4 11-1 4-3 10-2 11 2 5-2 10 0 10 4z"
          fill="#fff"
          opacity=".92"
        />
      </>
    ),
  },
  'edge-of-space': {
    cloth: '#142a5c',
    art: (
      <>
        {stars([24, 22, 2], [80, 26, 1.4], [15, 44], [36, 12, 1.2], [86, 47, 1.2])}
        {/* The air gets thinner and bluer, and then it ends. */}
        <circle cx="50" cy="126" r="75" fill="#1f4f94" />
        <circle cx="50" cy="126" r="67" fill="#3f8fd0" />
        <circle cx="50" cy="126" r="59" fill="#8fcdf0" />
        <circle cx="50" cy="126" r="52" fill="#4fae6a" />
        <path
          d="M0 78c12-14 30-25 50-25s38 11 50 25"
          fill="none"
          stroke={GOLD}
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <path
          d="M34 90c1-14 5-25 12-34"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
          opacity=".55"
          strokeLinecap="round"
        />
        <g transform="rotate(16 52 48)">
          {rocket('translate(52 52) scale(.72)')}
          {flame('translate(52 54) scale(.62)')}
        </g>
      </>
    ),
  },
  'own-orbit': {
    cloth: '#2b2f6e',
    art: (
      <>
        {stars([22, 24, 1.8], [40, 14, 1.2], [80, 76, 1.5], [16, 40, 1.1])}
        <path
          d="M22 72C8 58 60 14 84 28"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.200"
          opacity=".55"
        />
        <circle cx="48" cy="56" r="24" fill="#2f86c9" />
        <path
          d="M31 47c5-7 14-6 17-2s9 1 10 7-7 5-11 10-12 4-15 0-6-9-1-15zM56 66c5-3 10-1 11 2s-6 7-9 6-6-6-2-8z"
          fill="#4fae6a"
        />
        <path d="M48 32a24 24 0 010 48 34 34 0 000-48z" fill={INK} opacity=".28" />
        <path
          d="M22 72c12 12 52-8 60-30"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.800"
          strokeLinecap="round"
        />
        <g transform="rotate(32 83 40)">
          {rocket('translate(83 46) scale(.5)')}
          {flame('translate(83 48) scale(.45)')}
        </g>
      </>
    ),
  },
  // The chapters.
  orbit: {
    cloth: '#123a6b',
    art: (
      <>
        {stars([24, 30], [72, 22, 2], [80, 46], [34, 18])}
        <circle cx="50" cy="56" r="24" fill="#2f86c9" />
        <path
          d="M33 47c5-7 14-6 17-2s9 1 10 7-7 5-11 10-12 4-15 0-6-9-1-15zM58 65c5-3 11-1 12 2s-6 8-10 7-6-7-2-9z"
          fill="#4fae6a"
        />
        <path d="M50 32a24 24 0 010 48 34 34 0 000-48z" fill={INK} opacity=".28" />
        <g fill="none" stroke={GOLD} strokeWidth="2.600">
          <path d="M12 70c6 6 34 2 52-12S92 26 86 24" />
        </g>
        {craft('translate(26 71) rotate(-14) scale(.6)', GOLD)}
        {craft('translate(76 47) rotate(-46) scale(.6)', GOLD)}
      </>
    ),
  },
  rocket: {
    cloth: '#e0672c',
    art: (
      <>
        <circle cx="50" cy="60" r="27" fill="#ffd23f" />
        <path d="M4 82c16-7 30-3 46-4s30-3 46 3v19H4z" fill="#5b2a3c" />
        {flame('translate(50 66)')}
        {rocket('translate(50 66) scale(.92)')}
        <path
          d="M18 88c2-9 12-11 17-5 5-6 12-4 15 0 4-5 12-6 15 0 7-5 16-3 17 5l-6 10H24z"
          fill="#ffe3b0"
        />
      </>
    ),
  },
  moon: {
    cloth: '#24305e',
    art: (
      <>
        {stars([20, 34], [78, 30, 2.2], [64, 16], [36, 18, 1.2])}
        <circle cx="24" cy="24" r="8" fill="#2f86c9" />
        <path d="M18 21c3-3 7-2 8 0s4 2 3 5-5 3-8 2-5-4-3-7z" fill="#4fae6a" />
        <circle cx="50" cy="104" r="48" fill="#cfd3dc" />
        <path d="M50 56a48 48 0 0148 48H50z" fill="#9da5b7" opacity=".6" />
        <ellipse cx="26" cy="77" rx="8" ry="3.500" fill="#9da5b7" />
        <ellipse cx="78" cy="80" rx="9" ry="3.600" fill="#7f889d" />
        <ellipse cx="46" cy="87" rx="6" ry="2.400" fill="#9da5b7" />
        <path
          d="M43 57l-10 15M57 57l10 15M30 72h7M63 72h7"
          stroke={PALE}
          strokeWidth="2.600"
          strokeLinecap="round"
        />
        <path d="M40 46h20l3 13H37z" fill={GOLD} />
        <path d="M50 46h10l3 13H50z" fill="#b56a00" opacity=".5" />
        <path d="M43 32h14l4 7-3 8H42l-3-8z" fill={PALE} />
        <circle cx="50" cy="39" r="3.500" fill="#24508c" />
        <path d="M47 59h6l2 5H45z" fill="#5a6475" />
      </>
    ),
  },
  mars: {
    cloth: '#5a2036',
    art: (
      <>
        {stars([20, 38, 1.3], [80, 30], [34, 16, 2])}
        <circle cx="70" cy="28" r="8" fill="#ffe3b0" />
        <path d="M4 58c18-9 24 2 40-5s28-8 52 3v44H4z" fill="#c4502b" />
        <path d="M4 72c20-6 32 3 50-2s28-2 42 2v28H4z" fill="#e0753e" />
        <path d="M12 62l9-10h8l7 8z" fill="#a03c22" />
        <path d="M34 66h32M50 66V55" stroke="#5a6475" strokeWidth="3" strokeLinecap="round" />
        <path d="M30 50h36l4 9H28z" fill={PALE} />
        <path d="M28 47l40-1v5H28z" fill="#24508c" />
        <path d="M60 46V30M54 26h13v7H54z" stroke={PALE} strokeWidth="2.600" fill={PALE} />
        <circle cx="64" cy="29.500" r="2.200" fill={INK} />
        {[34, 50, 66].map((x) => (
          <g key={x}>
            <circle cx={x} cy="69" r="6.500" fill={INK} />
            <circle cx={x} cy="69" r="2.400" fill="#9aa5b5" />
          </g>
        ))}
      </>
    ),
  },
  europa: {
    cloth: '#101c40',
    art: (
      <>
        <circle cx="86" cy="22" r="30" fill="#e2a868" />
        <path
          d="M56 18c18 5 34 3 48-2v8c-16 5-32 5-47 1zM60 34c14 4 28 3 42-2v6c-12 5-26 6-38 2z"
          fill="#a9552f"
        />
        {stars([22, 24, 2], [40, 14, 1.2], [14, 46, 1.2])}
        <circle cx="42" cy="62" r="32" fill="#dcecf4" />
        <path d="M42 30a32 32 0 010 64 46 46 0 000-64z" fill="#7fa9c9" opacity=".55" />
        <g fill="none" stroke="#b0633d" strokeWidth="1.900" strokeLinecap="round">
          <path d="M12 56c16-8 30 6 60-6M16 78c14-16 26-14 40-42M24 38c8 14 24 20 46 36M34 93c0-14 12-20 32-32" />
        </g>
        {craft('translate(74 78) rotate(-24) scale(.62)', GOLD)}
      </>
    ),
  },
  // The goals of the first chapter.
  // Somebody on the ground hears it. The satellite itself is on the patch of the job.
  'first-signal': {
    cloth: '#4a3a8c',
    art: (
      <>
        {stars([20, 40, 1.4], [36, 20, 2], [50, 33, 1.2])}
        <path d="M4 82c20-8 60-10 92-2v24H4z" fill="#57b877" />
        <path d="M34 86l9-24h12l9 24z" fill="#9aa5b5" />
        <path d="M49 62h6l9 24H52z" fill="#000" opacity=".16" />
        <g transform="rotate(38 48 54)">
          <path d="M18 44h60c-2 17-14 26-30 26S20 61 18 44z" fill={PALE} />
          <path d="M48 44h30c-2 17-14 26-30 26z" fill="#000" opacity=".12" />
          <ellipse cx="48" cy="44" rx="30" ry="6.500" fill="#cfd8e4" />
          <path d="M34 45l14-19 14 19" stroke="#5a6475" strokeWidth="2.600" fill="none" />
          <circle cx="48" cy="25" r="4.500" fill={RED} />
        </g>
        <g fill="none" stroke={GOLD} strokeWidth="4.200" strokeLinecap="round">
          <path d="M71 21a14 14 0 018 9M75 11a25 25 0 0114 17" />
        </g>
      </>
    ),
  },
  lab: {
    cloth: '#a5cf5c',
    art: (
      <>
        <path d="M4 82h92v20H4z" fill="#3f7d3a" />
        <path d="M26 78h48v7H26z" fill={INK} />
        <path d="M58 34c18 6 22 30 6 45h-9c13-11 13-29-2-36z" fill="#24508c" />
        <path d="M30 67h30v6H30z" fill={INK} />
        <path d="M36 62h16v5H36z" fill="#5cc0ff" />
        <g transform="rotate(-24 48 38)">
          <path d="M40 22h16v28H40z" fill={PALE} />
          <path d="M48 22h8v28h-8z" fill="#000" opacity=".13" />
          <path d="M43 10h10v12H43z" fill={INK} />
          <path d="M40 27h16v5H40z" fill={GOLD} />
          <path d="M44 50h8v9h-8z" fill={INK} />
        </g>
        <circle cx="66" cy="60" r="5" fill={GOLD} />
      </>
    ),
  },
  eyes: {
    cloth: '#0f8f8a',
    art: (
      <>
        <path d="M12 50c12-20 26-27 38-27s26 7 38 27C76 70 62 77 50 77S24 70 12 50z" fill={PALE} />
        <circle cx="50" cy="50" r="20" fill="#24508c" />
        <circle cx="50" cy="50" r="13" fill="#2f86c9" />
        <path d="M43 45c3-4 8-3 9-1s5 1 5 4-4 3-6 5-7 2-8-1-2-5 0-7z" fill="#4fae6a" />
        <circle cx="57" cy="42" r="3.500" fill="#fff" />
        <path
          d="M50 9v9M29 14l4 8M71 14l-4 8"
          stroke={GOLD}
          strokeWidth="4"
          strokeLinecap="round"
        />
      </>
    ),
  },
  // A print of the photo that the three of them take together.
  'whole-earth': {
    cloth: '#e2a52b',
    art: (
      <g transform="rotate(-7 50 50)">
        <path d="M23 19h58v66H23z" fill="#7a4600" opacity=".35" />
        <path d="M20 15h58v66H20z" fill="#fbf8ef" />
        <path d="M25 20h48v46H25z" fill={INK} />
        {stars([31, 26, 1.1], [68, 60, 1.1], [67, 25, 0.9])}
        <circle cx="49" cy="43" r="18" fill="#2f86c9" />
        <path
          d="M36 36c4-6 11-5 13-2s7 1 7 5-5 4-8 8-9 3-11 0-5-7-1-11zM52 50c4-2 9-1 9 2s-5 6-8 5-4-5-1-7z"
          fill="#4fae6a"
        />
        <path d="M49 25a18 18 0 010 36 26 26 0 000-36z" fill={INK} opacity=".3" />
        <path d="M39 9h20v10H39z" fill="#5cc0ff" opacity=".85" />
        {[34, 49, 64].map((x) => (
          <circle key={x} cx={x} cy="73.500" r="3.200" fill={RED} />
        ))}
      </g>
    ),
  },
  // Chapter 2.
  stages: {
    cloth: '#2f6f9f',
    art: (
      <>
        <path
          d="M12 14h76M12 32h76M12 50h76M12 68h76M12 86h76M20 8v84M38 8v84M62 8v84M80 8v84"
          stroke="#fff"
          strokeWidth="1"
          opacity=".25"
        />
        <path d="M41 27c1-9 6-14 9-17 3 3 8 8 9 17z" fill={RED} />
        <path d="M41 33h18v14H41z" fill={PALE} />
        <path d="M41 53h18v26H41z" fill={PALE} />
        <path d="M50 33h9v14h-9zM50 53h9v26h-9z" fill="#000" opacity=".13" />
        <path d="M41 60h18v5H41z" fill={GOLD} />
        <path d="M43 83h4l2 7h-8zM53 83h4l2 7h-8z" fill="#5a6475" />
        <path
          d="M70 27v52M66 27h8M66 79h8"
          stroke={GOLD}
          strokeWidth="2.400"
          strokeLinecap="round"
        />
        <path d="M30 40l-7 0M30 66l-7 0" stroke={GOLD} strokeWidth="2.400" strokeLinecap="round" />
      </>
    ),
  },
  capsule: {
    cloth: '#5cb0e4',
    art: (
      <>
        <path d="M4 78c12-5 20 3 32 0s20-4 32 0 18 2 28-1v23H4z" fill="#1c5c9c" />
        <path
          d="M22 38c2-18 15-26 28-26s26 8 28 26c-5-4-9-4-14 0-5-4-9-4-14 0-5-4-9-4-14 0-5-4-9-4-14 0z"
          fill={PALE}
        />
        <path d="M36 38c1-14 7-24 14-26 7 2 13 12 14 26-5-4-9-4-14 0-5-4-9-4-14 0z" fill={RED} />
        <path
          d="M23 38l22 20M37 38l9 20M63 38l-9 20M77 38L55 58"
          stroke={INK}
          strokeWidth="1.300"
        />
        <path d="M44 57h12l8 17c-8 4-20 4-28 0z" fill="#3a4663" />
        <path d="M36 74c8 4 20 4 28 0l1 4c-8 4-22 4-30 0z" fill="#b56a00" />
        <circle cx="50" cy="65" r="3.200" fill="#ffe27a" />
      </>
    ),
  },
  station: {
    cloth: '#1b2b55',
    art: (
      <>
        {stars([22, 24, 2], [78, 74], [70, 18, 1.3])}
        {earth}
        <g transform="rotate(-14 50 50)">
          <path d="M20 47h60v4H20z" fill="#9aa5b5" />
          <path
            d="M14 26h10v18H14zM14 54h10v18H14zM76 26h10v18H76zM76 54h10v18H76z"
            fill="#24508c"
            stroke={PALE}
            strokeWidth="1.500"
          />
          <path d="M34 41h15v16H34z" fill={PALE} />
          <path d="M49 43h5v12h-5z" fill={GOLD} />
          <path d="M54 41h14v16H54z" fill="#cfd8e4" />
          <path
            d="M39 57l-3 8 5 5M41 70l3-2"
            stroke={GOLD}
            strokeWidth="2.200"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="41" cy="49" r="3" fill="#24508c" />
          <circle cx="61" cy="49" r="3" fill="#24508c" />
          {/* Somebody is just arriving. */}
          <path d="M47 26h8l3 11H44z" fill={PALE} />
          <path d="M51 26h4l3 11h-7z" fill="#000" opacity=".14" />
          <path d="M44 37h14v4H44z" fill={RED} />
        </g>
      </>
    ),
  },
  // Chapter 3.
  astronaut: {
    cloth: '#ffb71b',
    art: (
      <>
        <path d="M22 100c0-20 10-30 28-30s28 10 28 30z" fill={PALE} />
        <path d="M50 70c18 0 28 10 28 30H50z" fill="#000" opacity=".12" />
        <path d="M40 84h20v9H40z" fill={RED} />
        <circle cx="50" cy="45" r="28" fill={PALE} />
        <path d="M50 17a28 28 0 010 56z" fill="#000" opacity=".1" />
        <path d="M29 43c0-12 9-17 21-17s21 5 21 17-9 19-21 19-21-7-21-19z" fill={INK} />
        <path d="M34 42c1-7 6-11 13-11-5 4-8 10-7 18-4-1-6-4-6-7z" fill="#5cc0ff" />
        <circle cx="62" cy="50" r="4.500" fill="#2f86c9" />
        <path d="M18 40h5v13h-5zM77 40h5v13h-5z" fill="#9aa5b5" />
      </>
    ),
  },
  landing: {
    cloth: '#39406b',
    art: (
      <>
        {stars([22, 24], [76, 22, 2], [82, 46, 1.2])}
        <path d="M4 70c14-4 26-2 46-2s32-2 46 2v30H4z" fill="#cfd3dc" />
        <ellipse cx="24" cy="84" rx="9" ry="3" fill="#9da5b7" />
        <ellipse cx="74" cy="88" rx="10" ry="3.200" fill="#9da5b7" />
        <path d="M43 52h14l8 22c-9 5-21 5-30 0z" fill="#ffe27a" opacity=".9" />
        <path
          d="M16 74c4-8 14-8 18-3-3 5-12 6-18 3zM84 74c-4-8-14-8-18-3 3 5 12 6 18 3z"
          fill="#eef0f5"
        />
        <path
          d="M38 48l-10 14M62 48l10 14M25 62h7M68 62h7"
          stroke={PALE}
          strokeWidth="2.600"
          strokeLinecap="round"
        />
        <path d="M36 38h28l2 12H34z" fill={GOLD} />
        <path d="M40 24h20l4 7-3 8H39l-3-8z" fill={PALE} />
        <circle cx="50" cy="31" r="3.500" fill="#24508c" />
      </>
    ),
  },
  reuse: {
    cloth: '#8fd0f0',
    art: (
      <>
        <path d="M4 74h92v26H4z" fill="#2f86c9" />
        <path d="M20 78h60l-7 13H27z" fill="#5a6475" />
        <path d="M26 74h48v6H26z" fill={INK} />
        <path d="M44 74.500h12v3H44z" fill={GOLD} />
        <path d="M43 60h14l5 14H38z" fill="#ffe27a" />
        <path d="M42 18h16v38H42z" fill={PALE} />
        <path d="M50 18h8v38h-8z" fill="#000" opacity=".13" />
        <path d="M42 24h16v5H42z" fill={RED} />
        <path
          d="M42 48l-11 17M58 48l11 17"
          stroke={INK}
          strokeWidth="3.200"
          strokeLinecap="round"
        />
        <path d="M44 56h12l2 4H42z" fill="#3a4663" />
        <path
          d="M22 44V20l-6 7M22 20l6 7M78 20v24l-6-7M78 44l6-7"
          stroke={RED}
          strokeWidth="3.600"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  // Chapter 4.
  rover: {
    cloth: '#f0b184',
    art: (
      <>
        <circle cx="26" cy="28" r="8" fill="#fff3da" />
        <path d="M4 74c16-6 30-2 46-4s30 0 46 4v26H4z" fill="#b8452a" />
        <path d="M58 46V24" stroke={INK} strokeWidth="3" />
        <path d="M48 16h20v11H48z" fill={PALE} />
        <circle cx="54" cy="21.500" r="3" fill={INK} />
        <circle cx="63" cy="21.500" r="2" fill={INK} />
        <path d="M24 46h46l5 12H22z" fill={PALE} />
        <path d="M18 41l44-2v6l-44 1z" fill="#24508c" />
        <path
          d="M74 52l10-6 4 10"
          stroke={INK}
          strokeWidth="2.800"
          fill="none"
          strokeLinecap="round"
        />
        <path d="M30 70l10-11h22l10 11" stroke={INK} strokeWidth="2.800" fill="none" />
        {[29, 50, 71].map((x) => (
          <g key={x}>
            <circle cx={x} cy="71" r="8" fill={INK} />
            <circle cx={x} cy="71" r="3" fill="#9aa5b5" />
          </g>
        ))}
      </>
    ),
  },
  shield: {
    cloth: '#7a2434',
    art: (
      <>
        {stars([24, 20], [40, 12, 1.2], [18, 38, 1.2])}
        <g transform="rotate(-32 50 54)">
          <path
            d="M24 60C22 34 30 14 34 4c2 10 6 12 8 0 3 10 7 12 8-4 2 14 6 14 8 3 3 10 6 10 8 2 4 10 12 30 10 55z"
            fill="#ff8a3d"
          />
          <path
            d="M30 60c-1-18 5-30 9-38 2 8 5 8 7 1 2 9 6 9 8 0 3 8 5 8 7 2 5 10 10 22 9 35z"
            fill="#ffe27a"
          />
          <path d="M38 40h24l8 20H30z" fill={PALE} />
          <path d="M44 32h12l6 8H38z" fill="#9aa5b5" />
          <path d="M22 59h56c-4 14-16 20-28 20s-24-6-28-20z" fill="#3a2410" />
          <path d="M27 66h46M34 73h32" stroke="#ff8a3d" strokeWidth="1.800" />
        </g>
      </>
    ),
  },
  // The goals of chapter 4.
  /** It comes past the Earth once more, and lets itself be thrown. */
  'to-mars': {
    cloth: '#1d2550',
    art: (
      <>
        {stars([18, 24, 1.5], [44, 14], [88, 62, 1.4], [70, 84, 1.2])}
        <circle cx="80" cy="24" r="9" fill="#d9683a" />
        <path d="M80 15a9 9 0 010 18 13 13 0 000-18z" fill="#7d2b1e" opacity=".6" />
        <circle cx="36" cy="66" r="19" fill="#2f86c9" />
        <path
          d="M23 58c4-6 11-5 14-1s8 1 8 6-6 4-9 8-9 3-12 0-4-8-1-13zM42 73c4-2 8 0 8 3s-5 5-7 4-4-5-1-7z"
          fill="#4fae6a"
        />
        <path d="M36 47a19 19 0 010 38 27 27 0 000-38z" fill={INK} opacity=".28" />
        <path
          d="M4 40C10 70 14 94 38 94 66 94 64 58 74 36"
          fill="none"
          stroke={GOLD}
          strokeWidth="3"
          strokeLinecap="round"
        />
        {craft('translate(66 55) rotate(-64) scale(.68)')}
      </>
    ),
  },
  /** One goes round it, one stands on it. */
  'mars-scout': {
    cloth: '#4a1d38',
    art: (
      <>
        {stars([18, 26, 1.8], [50, 12, 1.3], [86, 40, 1.4])}
        <circle cx="50" cy="118" r="62" fill="#d4643a" />
        <path d="M50 56a62 62 0 0162 62H60c14-20 8-44-10-62z" fill="#8f3a24" opacity=".55" />
        <ellipse cx="26" cy="80" rx="8" ry="3" fill="#a0452a" />
        <ellipse cx="70" cy="88" rx="10" ry="3.600" fill="#8f3a24" />
        <path
          d="M8 62C16 40 34 28 54 26s32 6 38 18"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.200"
          strokeDasharray="5 4"
        />
        {craft('translate(68 29) rotate(16) scale(.78)')}
        <path d="M40 63l-7 12M50 63v13M60 63l7 12" stroke={PALE} strokeWidth="2.800" />
        <path d="M38 53h24l3 11H35z" fill={PALE} />
        <path d="M22 55l15-2v6l-15 2zM78 55l-15-2v6l15 2z" fill="#24508c" />
        <path d="M50 53v-9" stroke={PALE} strokeWidth="2.200" />
        <circle cx="50" cy="43" r="3" fill={GOLD} />
      </>
    ),
  },
  /** A piece of Mars, with a fence around it. */
  'red-yard': {
    cloth: '#7cc8ee',
    art: (
      <>
        <circle cx="22" cy="24" r="9" fill="#ffe27a" />
        <path d="M0 52c24-10 60-10 100 0v48H0z" fill="#4fae6a" />
        <path d="M60 50V36l12-9 12 9v14z" fill="#e7dcc4" />
        <path d="M57 38l15-12 15 12-3 4-12-9-12 9z" fill={RED} />
        <path d="M69 42h7v8h-7z" fill="#24508c" />
        <path d="M8 66c20-10 62-12 86-2 6 16-8 30-44 30S2 82 8 66z" fill="#d4643a" />
        <path
          d="M22 88c16-10 40-2 62-14M16 80c16-10 40-2 60-14"
          fill="none"
          stroke="#8f3a24"
          strokeWidth="2.400"
          strokeDasharray="4 2.500"
        />
        <path d="M80 80l5-5 6 3 1 6h-11zM16 72l4-4 5 3v4h-9z" fill="#8f3a24" />
        <path d="M34 58h26l3 9H31z" fill={PALE} />
        <path d="M30 54l32-1v5H30z" fill="#24508c" />
        <path d="M56 53V41M51 38h11v6H51z" stroke={PALE} strokeWidth="2.200" fill={PALE} />
        <circle cx="58.500" cy="41" r="1.700" fill={INK} />
        {[35, 47, 59].map((x) => (
          <circle key={x} cx={x} cy="70" r="5" fill={INK} stroke="#9aa5b5" strokeWidth="1.400" />
        ))}
      </>
    ),
  },
  /** On ropes, the last metres. */
  'rover-lands': {
    cloth: '#e0935c',
    art: (
      <>
        <circle cx="80" cy="22" r="7" fill="#fff3da" />
        <path d="M4 70c18-9 28-1 46-5s30-3 46 3v32H4z" fill="#b8492a" />
        <path d="M4 82c24-7 60-7 92 0v18H4z" fill="#d9683a" />
        <path d="M36 24l-8 15 5 1zM64 24l8 15-5 1z" fill="#ffe27a" />
        <path d="M32 16h36l5 9H27z" fill={PALE} />
        <path d="M50 16h18l5 9H50z" fill="#000" opacity=".13" />
        <path d="M27 24h9v4h-9zM64 24h9v4h-9z" fill="#5a6475" />
        <path d="M40 25l-1 34M50 25v32M60 25l1 34" stroke={INK} strokeWidth="1.500" />
        <path d="M34 59h31l3 9H31z" fill={PALE} />
        <path d="M30 56h38v4H30z" fill="#24508c" />
        {[35, 49.5, 64].map((x) => (
          <circle
            key={x}
            cx={x}
            cy="72"
            r="5.600"
            fill={INK}
            stroke="#9aa5b5"
            strokeWidth="1.500"
          />
        ))}
        <path
          d="M8 88c6-9 14-8 18-3 5-5 12-3 13 2M92 88c-6-9-14-8-18-3-5-5-12-3-13 2"
          fill="#f0b184"
        />
      </>
    ),
  },
  /** Water has drawn these lines, very long ago. */
  'old-river': {
    cloth: '#e8a56c',
    art: (
      <>
        <circle cx="74" cy="20" r="7" fill="#fff3da" />
        <path d="M0 40l16-9 14 6 18-10 16 9 14-6 22 10v20H0z" fill="#a0452a" />
        <path d="M0 48c30-6 70-6 100 0v52H0z" fill="#c8562f" />
        <path
          d="M56 47c-14 6 14 10-4 17S22 74 34 84s2 12-4 18h46c4-12-10-14 0-24s16-14-2-20-4-8-6-11z"
          fill="#8a3520"
        />
        <path
          d="M60 49c-8 6 14 9 0 15s-26 9-15 19 3 12 0 17"
          fill="none"
          stroke="#e59a6c"
          strokeWidth="2"
        />
        <path d="M52 74l12-9 16 3 6 12-6 11-20 1-10-8z" fill={PALE} />
        <path d="M80 68l6 12-6 11-20 1 6-8 14-3z" fill="#000" opacity=".16" />
        <g fill="none" strokeWidth="2.600">
          <path d="M53 77c10-4 20-3 31 1" stroke="#b0633d" />
          <path d="M52 83c10-3 22-3 32 1" stroke="#7fa9c9" />
          <path d="M57 88c8-2 16-2 23 0" stroke="#b0633d" />
        </g>
      </>
    ),
  },
  // Chapter 5.
  ...EUROPA_PICTURES,
  /** Nobody has seen it yet, so only its outline is there. */
  ship: {
    cloth: '#d99d62',
    art: (
      <>
        <path
          d="M0 14c34 8 66 8 100 0v12c-34 8-66 8-100 0zM0 62c34 8 66 8 100 0v16c-34 8-66 8-100 0z"
          fill="#b1613b"
        />
        <path d="M0 40c34 7 66 7 100 0v7c-34 7-66 7-100 0z" fill="#efc894" />
        <g transform="rotate(-16 50 50)">
          <path
            d="M3 43h15v14H3zM19.500 43h15v14h-15zM65.500 43h15v14h-15zM82 43h15v14H82z"
            fill={INK}
          />
          <path d="M34 48.500h32v3H34z" fill={INK} />
          <path d="M42 36h16l3 26H39z" fill={INK} />
          <path d="M34 26h32c-3 9-9 13-16 13s-13-4-16-13zM49 17h2v10h-2z" fill={INK} />
          <path d="M45 62h10l3 8H42z" fill={INK} />
        </g>
      </>
    ),
  },
  /** The own town at night, and somebody very fast above it. */
  home: {
    cloth: '#101c40',
    art: (
      <>
        {stars([20, 18, 1.6], [84, 14, 1.3], [54, 24, 1.1], [14, 42, 1.2])}
        <circle cx="50" cy="122" r="68" fill="#1b4c82" />
        <circle cx="50" cy="122" r="63" fill="#12325f" />
        <path d="M16 78c14-14 28-10 38-14s28 2 34 18c-20 8-52 10-72-4z" fill="#1e4a3f" />
        <g fill="#ffd98a">
          {[
            [38, 74, 2.4],
            [45, 71, 3],
            [52, 74, 3.4],
            [59, 71, 2.6],
            [48, 79, 2.6],
            [57, 79, 2],
            [66, 76, 2],
            [33, 79, 1.6],
            [70, 82, 1.5],
          ].map(([x, y, r]) => (
            <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r={r} />
          ))}
        </g>
        <circle cx="52" cy="75" r="15" fill="#ffd98a" opacity=".22" />
        <path
          d="M2 60C24 38 66 34 98 50"
          fill="none"
          stroke={GOLD}
          strokeWidth="2.600"
          strokeDasharray="6 4"
        />
        <g transform="translate(62 41) rotate(8)">
          <path d="M-26-4h20V4h-20zM6-4h20V4H6z" fill="#24508c" stroke={PALE} strokeWidth="1.500" />
          <path d="M-6-6H6V7H-6z" fill={GOLD} />
          <path d="M-8-15H8c-2 6-5 9-8 9s-6-3-8-9z" fill={PALE} />
        </g>
      </>
    ),
  },
  ocean: {
    cloth: '#0a3558',
    art: (
      <>
        <path d="M4 0h92v34H4z" fill="#101c40" />
        {stars([30, 16, 1.6], [76, 14, 1.2])}
        <path
          d="M4 32l14-3 16 4 20-5 18 4 24-3v27l-16-4-14 6-18-5-16 5-14-4-14 3z"
          fill="#dcecf4"
        />
        <path d="M4 44l14 2 16-3 20 5 18-4 24 3v9l-16-4-14 6-18-5-16 5-14-4-14 3z" fill="#9cc6de" />
        <path
          d="M34 33l6 9-5 13M70 32l-4 10 5 12"
          stroke="#b0633d"
          strokeWidth="1.900"
          fill="none"
        />
        <path d="M50 24L32 90h36z" fill="#ffe27a" opacity=".34" />
        {craft('translate(50 20) scale(.62)', GOLD)}
        {/* What is in it, nobody knows. So nothing is drawn but water. */}
        <g fill="none" stroke="#5cc0ff" strokeWidth="2.200" strokeLinecap="round" opacity=".8">
          <path d="M14 70q5-4 10 0t10 0M44 76q5-4 10 0t10 0M70 68q5-4 10 0t10 0M24 84q5-4 10 0t10 0M62 88q5-4 10 0t10 0" />
        </g>
      </>
    ),
  },
  // What becomes possible on the way.
  larger: {
    cloth: '#3f9a5e',
    art: (
      <>
        <path d="M4 74h92v26H4z" fill="#1e6b52" />
        <path d="M16 76V60q11-9 22 0v16z" fill="#cfe6d4" />
        <path d="M22 76V66h10v10z" fill="#24508c" />
        <path d="M44 76V44q21-18 42 0v32z" fill={PALE} />
        <path d="M54 76V54h22v22z" fill="#24508c" />
        <path d="M44 48h42v4H44z" fill={GOLD} />
        <path
          d="M27 48V28l-7 8M27 28l7 8"
          stroke={GOLD}
          strokeWidth="4.500"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  land: {
    cloth: '#7cc8ee',
    art: (
      <>
        <circle cx="76" cy="26" r="10" fill="#ffd23f" />
        <path d="M4 58c20-12 38-8 50-4s26 2 42-4v50H4z" fill="#3f9a5e" />
        <path d="M30 100l12-42 8-1-6 43zM62 100l-4-43 8-1 14 44z" fill="#57b877" />
        <path d="M47 40h5v44h-5z" fill="#7a4a24" />
        <path d="M26 26h42l9 9-9 9H26z" fill={PALE} />
        <path d="M33 32h26M33 38h18" stroke="#24508c" strokeWidth="2.600" strokeLinecap="round" />
      </>
    ),
  },
  extras: {
    cloth: '#c23b6b',
    art: (
      <>
        <path d="M24 48h52v36H24z" fill={PALE} />
        <path d="M50 48h26v36H50z" fill="#000" opacity=".1" />
        <path d="M19 37h62v13H19z" fill="#ffe3b0" />
        <path d="M44 37h12v47H44z" fill={GOLD} />
        <path
          d="M50 37c-5-15-24-17-21-6 2 6 12 6 21 6zM50 37c5-15 24-17 21-6-2 6-12 6-21 6z"
          fill={GOLD}
          stroke="#b56a00"
          strokeWidth="2"
        />
      </>
    ),
  },
};

const EDGE = 'M50 5a45 45 0 010 90 45 45 0 010-90z';

/**
 * A round patch of the journey. `sewn` says how much of its seam is done, from 0 to 1. The rest is
 * still chalk on the cloth.
 */
export function JourneyPatch({
  name,
  sewn = 1,
  size,
  className = '',
}: {
  name: PictureName;
  sewn?: number;
  size?: number;
  className?: string;
}) {
  const { cloth, art } = PICTURES[name];
  // One of its own, because a patch that is hidden elsewhere on the page clips nothing.
  const clip = useId();
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`jp ${className}`}
      data-sewn={sewn >= 1 || undefined}
      style={{ '--sewn': sewn } as React.CSSProperties}
      aria-hidden="true"
    >
      <clipPath id={clip}>
        <path d={EDGE} />
      </clipPath>
      <path d={EDGE} fill={cloth} />
      <g clipPath={`url(#${clip})`} className="jp-art">
        {art}
        <rect width="100" height="100" fill="url(#jp-weave)" />
      </g>
      <path d={EDGE} className="jp-chalk" />
      {sewn > 0 && (
        <>
          <path d={EDGE} pathLength="1" className="jp-seam" />
          <path d={EDGE} pathLength="1" className="jp-seam jp-shade" />
        </>
      )}
      {sewn >= 1 && <path d={EDGE} className="jp-thread" />}
    </svg>
  );
}

/** The cloth that all patches share. It has to be on the page once. */
export const JourneyCloth = () => (
  <svg width="0" height="0" className="absolute" aria-hidden="true">
    <pattern id="jp-weave" width="2.400" height="2.400" patternUnits="userSpaceOnUse">
      <path d="M0 .6H2.400" stroke="#000" strokeOpacity=".1" strokeWidth=".6" />
      <path d="M.6 0V2.400" stroke="#fff" strokeOpacity=".07" strokeWidth=".5" />
    </pattern>
  </svg>
);
