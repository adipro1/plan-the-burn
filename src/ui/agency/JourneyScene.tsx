import type { CSSProperties } from 'react';
import { ShipOutline } from './JourneyCards.tsx';

/** The picture is this large. Around it the sky and the Earth go on, for windows of any shape. */
export const MAP = { wide: 1600, high: 900 } as const;

/** Where the patches of the five chapters are sewn on. */
export const STATIONS: readonly (readonly [number, number])[] = [
  [286, 432],
  [572, 232],
  [846, 396],
  [1112, 218],
  [1384, 382],
];

/** The thread: from the field to the first chapter, and from each chapter to the next. */
const WAYS = [
  'M141 606C116 540 128 446 286 432',
  'M286 432C400 404 396 232 572 232',
  'M572 232C716 232 660 396 846 396',
  'M846 396C960 396 1034 334 984 288S872 340 944 366 996 218 1112 218',
  'M1112 218C1262 218 1220 382 1384 382',
] as const;

const EARTH = { x: 190, y: 1520, r: 860 };
const PALE = '#f3f0e6';
const GOLD = '#ffb71b';

/** Turns something that stands on the Earth so far around it, in degrees from the top. */
const onEarth = (degrees: number, height = 0) =>
  `rotate(${String(degrees)} ${String(EARTH.x)} ${String(EARTH.y)}) translate(${String(EARTH.x)} ${String(EARTH.y - EARTH.r - height)})`;

/** Always the same stars, thrown over the sky once. */
const STARS = (() => {
  let dice = 11;
  const next = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: 210 }, () => ({
    x: Math.round(next() * 2700 - 500),
    y: Math.round(next() * 1500 - 600),
    r: 0.8 + next() ** 4 * 2.6,
    dim: 0.35 + next() * 0.6,
  }));
})();

/** The Great Bear, as chalk lines between real stars. */
const BEAR = [
  [70, 176],
  [111, 158],
  [143, 176],
  [178, 188],
  [190, 226],
  [244, 224],
  [250, 182],
] as const;
const line = (points: readonly (readonly [number, number])[]) =>
  `M${points.map(([x, y]) => `${String(x)} ${String(y)}`).join('L')}`;

const AIR = [
  [1330, '#0f2549'],
  [1200, '#14335f'],
  [1090, '#1b4c82'],
  [1010, '#2a72b0'],
  [950, '#4f9fd6'],
  [908, '#8accee'],
  [880, '#ffe9bd'],
] as const;

/** One tree, its foot at the origin. */
const tree = (x: number, size = 1) => (
  <g key={x} transform={`${onEarth(x)} scale(${String(size)})`}>
    <path d="M-1.500 2h3v-9h-3z" fill="#6b4a2a" />
    <circle cy="-14" r="9" fill="#2f7d55" />
    <path d="M0-23a9 9 0 010 18z" fill="#1e6b52" />
  </g>
);

/** Sky, planets, the Earth and the field on it. Nothing in here ever moves. */
export function Scene() {
  const { x, y, r } = EARTH;
  return (
    <svg viewBox={`0 0 ${String(MAP.wide)} ${String(MAP.high)}`} aria-hidden="true">
      <defs>
        <clipPath id="js-earth">
          <circle cx={x} cy={y} r={r} />
        </clipPath>
        <clipPath id="js-jupiter">
          <circle cx="1590" cy="318" r="262" />
        </clipPath>
        <clipPath id="js-moon">
          <circle cx="792" cy="112" r="66" />
        </clipPath>
        <pattern id="js-weave" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 1H4" stroke="#000" strokeOpacity=".1" />
          <path d="M1 0V4" stroke="#fff" strokeOpacity=".035" />
        </pattern>
      </defs>
      <path d="M-1200-900h4000v2700h-4000z" fill="#0b1a36" />
      {/* A lighter road through the night, as on an old map of the stars. */}
      <path
        d="M700-900C820-500 1000-100 1240 160S1700 700 2800 900V500C2100 420 1700 120 1500-200S1300-700 1280-900z"
        fill="#10244a"
      />
      <path
        d="M860-900C960-500 1130-120 1330 100S1900 560 2800 760V600C2100 500 1640 160 1450-160S1180-700 1140-900z"
        fill="#152d59"
      />
      {STARS.map((star) => (
        <circle
          key={`${String(star.x)} ${String(star.y)}`}
          cx={star.x}
          cy={star.y}
          r={star.r}
          fill="#fff"
          opacity={star.dim}
        />
      ))}
      {AIR.map(([radius, fill]) => (
        <circle key={radius} cx={x} cy={y} r={radius} fill={fill} />
      ))}
      <g stroke={PALE} strokeOpacity=".4" strokeWidth="1.400" fill="none" strokeDasharray="4 5">
        <path d={`${line(BEAR)}L178 188`} />
      </g>
      {BEAR.map(([cx, cy]) => (
        <path
          key={`${String(cx)} ${String(cy)}`}
          transform={`translate(${String(cx)} ${String(cy)}) scale(2.100)`}
          d="M0-2.600L.7-.7 2.600 0 .7.7 0 2.600-.7.7-2.600 0-.7-.7z"
          fill="#fff"
        />
      ))}

      {/* The Moon. */}
      <circle cx="792" cy="112" r="66" fill="#cfd5e2" />
      <g clipPath="url(#js-moon)">
        <g fill="#aab3c6">
          <ellipse cx="770" cy="86" rx="18" ry="13" />
          <ellipse cx="806" cy="122" rx="12" ry="9" />
          <circle cx="764" cy="132" r="8" />
          <circle cx="818" cy="82" r="6" />
        </g>
        <path d="M800 40a74 74 0 010 146h70V40z" fill="#0b1a36" opacity=".38" />
      </g>
      {/* Mars. */}
      <circle cx="1262" cy="92" r="30" fill="#d9683a" />
      <path d="M1262 62a30 30 0 010 60 42 42 0 000-60z" fill="#7d2b1e" opacity=".6" />
      <path d="M1238 86c10-6 18 2 28-2s12 4 6 8-22 2-34 2z" fill="#a4401f" />
      <path d="M1250 65c7-4 17-4 24 0-7 4-17 4-24 0z" fill={PALE} />
      {/* A comet. */}
      <g transform="translate(1010 92) rotate(24)">
        <path d="M0-5L-120-16-88-2-130 8-84 6-110 20 0 5z" fill="#5cc0ff" opacity=".35" />
        <path d="M0-3L-76-5-60 1-80 7 0 3z" fill="#bfe6f7" opacity=".7" />
        <circle r="6" fill="#fff" />
      </g>
      {/* Jupiter, which is too large for any map. */}
      <circle cx="1590" cy="318" r="262" fill="#e9bf8c" />
      <g clipPath="url(#js-jupiter)">
        <path d="M1300 96c120 26 420 20 640-14V20h-640z" fill="#c98f62" />
        <path
          d="M1300 150c140 30 400 24 640-14v40c-200 40-480 44-640 12zM1300 268c100 20 180-6 290 8s240 4 350-10v62c-160 26-250-4-360 8s-200 16-280-4zM1300 404c160 26 440 20 640-8v30c-220 34-480 34-640 8z"
          fill="#b1613b"
        />
        <path
          d="M1300 214c160 24 440 18 640-12v18c-220 28-480 34-640 10zM1300 462c160 24 440 18 640-8v60c-220 34-480 34-640 8z"
          fill="#d49a69"
        />
        <ellipse cx="1514" cy="366" rx="44" ry="24" fill="#d8432f" />
        <ellipse cx="1514" cy="366" rx="25" ry="12" fill="#f0926d" />
        <path d="M1690 40c150 140 150 420 0 560h240V40z" fill="#0b1a36" opacity=".3" />
      </g>
      <circle
        cx="1590"
        cy="318"
        r="262"
        fill="none"
        stroke="#fff3da"
        strokeWidth="5"
        strokeOpacity=".5"
      />
      {/* The ship of the last chapter. So far it is only an outline. */}
      <ShipOutline at="translate(1476 176) rotate(-14) scale(.6)" />

      {/* The sun comes up behind the Earth. */}
      <g transform={onEarth(-12.4, 10)}>
        {Array.from({ length: 15 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${String(i * 24)})`}
            d="M-5-74L0-104 5-74z"
            fill="#ffd23f"
          />
        ))}
        <circle r="62" fill="#ffd23f" />
        <circle r="50" fill="#ffe27a" />
      </g>

      {/* The Earth, with the island on top. */}
      <circle cx={x} cy={y} r={r} fill="#2f86c9" />
      <g clipPath="url(#js-earth)">
        <circle cx={x} cy={y} r={r - 26} fill="#2577b8" />
        <circle cx={x} cy={y} r={r - 74} fill="#1f69a6" />
        <path
          d="M-60 640H452c10 24-16 40-44 48 10 18-34 40-78 42-22 26-96 24-150 26-70 2-150-2-190-30-30-20-52-50-50-86z"
          fill="#ffe3b0"
        />
        <path
          d="M-60 640H434c4 20-22 32-46 38 4 18-32 34-72 36-24 24-90 24-140 26-66 2-138-6-174-30-28-20-46-42-62-70z"
          fill="#3f9a5e"
        />
        {/* Fields in rows. */}
        <path
          d="M150 655L108 742l54 2 14-88zM196 656l-8 88h46l-14-88zM240 657l28 84 46-14-46-70z"
          fill="#57b877"
        />
        <path d="M60 662l-52 44 36 20 40-62zM300 664l44 46 34-18-46-32z" fill="#7cc98d" />
        <g stroke="#1e6b52" strokeOpacity=".5" strokeWidth="2.400" strokeDasharray="6 5">
          <path d="M163 660l-28 80M209 660l1 80M254 662l37 70M72 668l-46 46M316 666l44 32" />
        </g>
      </g>
      <circle cx={x} cy={y} r={r} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />

      {[-10.6, -9.6, 9.4, 10.3, 14.6].map((at, i) => tree(at, [1.1, 1.5, 1.4, 1, 1.2][i]))}
      {/* The hall, the first thing that stands there. */}
      <g transform={`${onEarth(-3.2)} scale(1.500)`}>
        <path d="M-31 3v-20q31-26 62 0V3z" fill={PALE} />
        <path d="M0-30q17 0 31 13V3H0z" fill="#000" opacity=".1" />
        <path d="M-17 3v-19h34V3z" fill="#24508c" />
        <path d="M-17-11h34M-17-5h34" stroke="#3a6cae" strokeWidth="1.300" />
        <path d="M-31-17q31-26 62 0v4q-31-26-62 0z" fill={GOLD} />
        <path d="M0-30v-17" stroke={PALE} strokeWidth="1.600" />
        <path d="M0-47h15l-4 4 4 4H0z" fill="#d8432f" />
      </g>
      <g transform={`${onEarth(2.1)} scale(1.300)`}>
        <path d="M-13 3v-20h26V3z" fill="#e7dcc4" />
        <path d="M-16-17L0-29l16 12z" fill="#d8432f" />
        <path d="M-8-11h6v6h-6zM2-11h6v6H2z" fill="#24508c" />
      </g>
      {/* The tower, and somebody else's rocket. */}
      <g transform={`${onEarth(7.3)} scale(1.450)`}>
        <path d="M-18 3h36l-4-6h-28z" fill="#5a6475" />
        <path
          d="M8-3v-52h7v52M8-10l7-8M8-24l7-8M8-38l7-8M4-34h4M4-20h4"
          stroke="#d8432f"
          strokeWidth="2"
          fill="none"
        />
        <path d="M-7-3v-38c0-7 4-12 6.500-14C2-53 6-48 6-41v38z" fill={PALE} />
        <path d="M-.5-55C2-53 6-48 6-41v38H-.5z" fill="#000" opacity=".14" />
        <path d="M-7-22H6v4H-7z" fill="#24508c" />
      </g>
      {/* A boat has been here longer than any rocket. */}
      <g transform={`${onEarth(17.4)} scale(1.500)`}>
        <path d="M-14-2h28l-5 8H-9z" fill={PALE} />
        <path d="M0-4v-24L13-6zM-2-4v-19L-11-6z" fill="#d8432f" />
      </g>
      {/* Clouds and gulls. */}
      <g fill="#fff">
        <path
          opacity=".92"
          d="M372 566a14 14 0 013-27 20 20 0 0137-5 15 15 0 0124 11 11 11 0 01-2 21z"
        />
        <path
          opacity=".85"
          d="M26 540a11 11 0 012-21 16 16 0 0129-4 12 12 0 0119 9 9 9 0 01-2 16z"
        />
      </g>
      <g fill="none" stroke={PALE} strokeWidth="2.600" strokeLinecap="round">
        <path d="M330 628q7-8 13 0 6-8 13 0M362 610q5-6 10 0 5-6 10 0" />
      </g>
      <path d="M-1200-900h4000v2700h-4000z" fill="url(#js-weave)" />
    </svg>
  );
}

const EVERYWHERE = { x: 0, y: 0, width: MAP.wide, height: MAP.high };

/**
 * The thread from the field to Europa: gold where it is sewn, chalk where it is not. The needle
 * waits at its end. `sewn` has a share for every piece.
 */
export function Way({ sewn }: { sewn: readonly number[] }) {
  const last = Math.max(
    0,
    sewn.findLastIndex((share) => share > 0),
  );
  return (
    <svg viewBox={`0 0 ${String(MAP.wide)} ${String(MAP.high)}`} aria-hidden="true">
      {WAYS.map((d, i) => {
        const share = sewn[i] ?? 0;
        return (
          <g key={d} style={{ '--sewn': share, '--turn': i, '--of': last + 1 } as CSSProperties}>
            <path d={d} className="jw-chalk" />
            {share > 0 && (
              <>
                {/* What is sewn so far. The thread below it is whole. */}
                <mask id={`jw-${String(i)}`} maskUnits="userSpaceOnUse" {...EVERYWHERE}>
                  <path d={d} pathLength="1" className="jw-cover" />
                </mask>
                <g mask={`url(#jw-${String(i)})`}>
                  <path d={d} className="jw-under" />
                  <path d={d} className="jw-thread" />
                  <path d={d} className="jw-stitch" />
                </g>
              </>
            )}
          </g>
        );
      })}
      <g
        className="jw-needle"
        style={
          {
            offsetPath: `path('${WAYS[last] ?? WAYS[0]}')`,
            '--sewn': sewn[last] ?? 0,
            '--turn': last,
            '--of': last + 1,
          } as CSSProperties
        }
      >
        <path
          d="M-4 0L58 0"
          stroke="#050b18"
          strokeOpacity=".35"
          strokeWidth="9"
          strokeLinecap="round"
          transform="translate(3 5)"
        />
        <path d="M-6-3.500H8L60 0 8 3.500H-6a3.500 3.500 0 010-7z" fill={PALE} />
        <path d="M-6 0a3.500 3.500 0 003.500 3.500H8L60 0z" fill="#9fb0c6" />
        <path d="M-4 0H9" stroke="#24508c" strokeWidth="2.400" strokeLinecap="round" />
      </g>
    </svg>
  );
}
