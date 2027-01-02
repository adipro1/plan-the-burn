import type { ReactNode } from 'react';
import { ship } from './europaPictures.tsx';
import type { ChapterInfo } from '../../data/company/chapters.ts';

const PALE = '#f3f0e6';
const INK = '#0b1526';
const GOLD = '#ffb71b';
const RED = '#d8432f';

const stars = (seed: number, count: number, high: number) => {
  let dice = seed;
  const next = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => (
    <circle
      key={i}
      cx={(next() * 480).toFixed(0)}
      cy={(next() * high).toFixed(0)}
      r={(0.7 + next() ** 3 * 1.8).toFixed(1)}
      fill="#fff"
      opacity={(0.4 + next() * 0.6).toFixed(2)}
    />
  ));
};

/**
 * The ship of chapter 5, its middle at the origin, 400 wide. Nobody has built it yet, so it is only
 * a dark shape with a chalk line around it.
 */
export const ShipOutline = ({ at }: { at: string }) => (
  <g
    transform={at}
    fill={INK}
    stroke={PALE}
    strokeOpacity=".75"
    strokeWidth="2.200"
    strokeDasharray="5 5"
    strokeLinejoin="round"
  >
    <path d="M-60-4H60v8H-60z" />
    {[-200, -154, -108, 62, 108, 154].map((x) => (
      <path key={x} d={`M${String(x)}-28h44v56h-44z`} />
    ))}
    <path d="M-22-34h44l6 72h-56z" />
    <path d="M-2-98h4v26h-4z" />
    <path d="M-48-72h96c-6 26-24 40-48 40s-42-14-48-40z" />
    <path d="M-14 38h28l8 20h-44z" />
    <path d="M28 8l44 40 5-5-44-41z" />
  </g>
);

/** People from behind who look up: x and size. */
const crowd = (y: number, color: string, ...at: readonly (readonly [number, number])[]) => (
  <g fill={color}>
    {at.map(([x, k]) => (
      <path
        key={x}
        transform={`translate(${String(x)} ${String(y)}) scale(${String(k)})`}
        d="M-9 40V10c0-7 4-10 9-10s9 3 9 10v30zM-6-8a6 6 0 1112 0 6 6 0 01-12 0z"
      />
    ))}
  </g>
);

/** What waits in a chapter, as a view from a window. 480 by 300. */
const CARDS: Readonly<Partial<Record<ChapterInfo['key'], ReactNode>>> = {
  // Two people on an empty field, and the first thing that they have up there.
  orbit: (
    <>
      <path d="M0 0h480v300H0z" fill="#4a90cf" />
      <path d="M0 60c150-20 330-20 480 0v240H0z" fill="#79b4e2" />
      <path d="M0 116c150-16 330-16 480 0v184H0z" fill="#b5dbf2" />
      <g fill="#fff" opacity=".9">
        <path d="M40 92h104c12 0 12-18-2-18-4-16-26-20-36-8-12-10-30-4-32 10-16-4-44 14-34 16zM338 122h92c10 0 10-15-2-15-3-14-22-17-31-7-10-9-26-4-28 8-14-3-38 12-31 14z" />
      </g>
      <path d="M0 148h480v30H0z" fill="#2f7fb0" />
      <path d="M0 148h480v4H0z" fill="#8cc6e6" />
      <path d="M0 176c120-16 330-18 480-4v128H0z" fill="#5fa84f" />
      <path d="M0 206c140-18 340-16 480 2v92H0z" fill="#4a9145" />
      <path d="M0 250c150-16 330-16 480 4v46H0z" fill="#387a3b" />
      <path d="M222 300c8-44 30-76 74-118h10c-30 40-36 74-28 118z" fill="#d9b47c" />
      {/* Four poles and a string: here the hall will stand. */}
      <g stroke="#7a4f2c" strokeWidth="5" strokeLinecap="round">
        <path d="M330 232v-30M436 238v-32M322 206v-22M414 208v-22" />
      </g>
      <path
        d="M330 204l106 5M322 186l92 2M330 204l-8-18M436 209l-22-21"
        stroke={PALE}
        strokeWidth="2"
        strokeDasharray="6 4"
      />
      <path d="M436 206v-34l26 9-26 9" fill={RED} stroke="#7a4f2c" strokeWidth="3" />
      <path
        d="M-10 74C110 4 330-8 500 62"
        fill="none"
        stroke={PALE}
        strokeWidth="2.500"
        strokeDasharray="3 9"
        strokeLinecap="round"
      />
      <g transform="translate(286 24) rotate(8)">
        <path d="M-44-9h28V9h-28zM16-9h28V9H16z" fill="#24508c" stroke={PALE} strokeWidth="1.800" />
        <path d="M-35-9V9M-25-9V9M25-9V9M35-9V9" stroke={PALE} strokeWidth="1.200" />
        <path d="M-13-13h26v26h-26z" fill={GOLD} />
        <path d="M0-13h13v26H0z" fill="#d18e00" />
      </g>
      {/* Toni and you, from behind. */}
      <g transform="translate(118 196)">
        <path d="M-15 92V50h30v42H2V64h-4v28z" fill="#26324a" />
        <path d="M-20 54V16c0-14 8-20 20-20s20 6 20 20v38z" fill="#2f86c9" />
        <path d="M17 12l26-18 4 6-28 26z" fill="#2f86c9" />
        <circle cy="-20" r="14" fill="#f0b48c" />
        <path d="M-16-18c-2-20 8-24 16-24s18 4 16 24c-4 10-28 10-32 0z" fill="#e0532c" />
      </g>
      <g transform="translate(176 200)">
        <path d="M-14 88V48h28v40H2V62h-4v26z" fill="#4a3a2c" />
        <path d="M-19 52V16c0-13 8-19 19-19s19 6 19 19v36z" fill={GOLD} />
        <circle cy="-18" r="13" fill="#b9784f" />
        <path d="M-15-16c-2-18 7-22 15-22s17 4 15 22c-2 16-28 16-30 0z" fill="#33231a" />
      </g>
    </>
  ),
  // Your own rocket leaves your own pad, early in the morning.
  rocket: (
    <>
      <path d="M0 0h480v300H0z" fill="#2a5f9e" />
      <path d="M0 70c140-24 330-24 480 0v230H0z" fill="#5a93c8" />
      <path d="M0 124c150-20 330-20 480 0v176H0z" fill="#f2b27a" />
      <path d="M0 160c150-14 330-14 480 0v140H0z" fill="#ffd79a" />
      <circle cx="96" cy="196" r="34" fill="#fff0c4" />
      <path d="M0 200h480v100H0z" fill="#2c6f9c" />
      <path d="M58 208h76M70 217h52M82 226h28" stroke="#fff0c4" strokeWidth="3" />
      <path d="M196 214c70-16 200-18 284-8v94H150c4-40 20-76 46-86z" fill="#2f7d55" />
      <path d="M226 226h168l18 16H208z" fill="#9aa5b5" />
      {/* The tower stays where it is. */}
      <path d="M368 96v132M386 96v132" stroke={RED} strokeWidth="5" />
      <path
        d="M368 98l18 18-18 18 18 18-18 18 18 18-18 18 18 18M368 96h18M340 124h28M340 172h28"
        stroke={RED}
        strokeWidth="3"
        fill="none"
      />
      <g transform="translate(304 150)">
        <path d="M-17 0c-10 40 4 60 17 92C13 60 27 40 17 0z" fill="#ff8a3d" />
        <path d="M-9 0c-5 24 2 40 9 58 7-18 14-34 9-58z" fill="#ffe27a" />
        <path d="M-20-26l-17 22v14l17-10zM20-26l17 22v14L20-6z" fill={RED} />
        <path d="M-20 0v-96c0-24 10-36 20-44 10 8 20 20 20 44V0z" fill={PALE} />
        <path d="M0-140c10 8 20 20 20 44V0H0z" fill="#000" opacity=".13" />
        <path d="M-19-102c2-20 10-30 19-38 9 8 17 18 19 38z" fill={RED} />
        <path d="M-20-44h40v11h-40z" fill={GOLD} />
        <circle cy="-72" r="9" fill="#24508c" />
      </g>
      <g fill="#fff3da">
        <circle cx="304" cy="236" r="26" />
        <circle cx="268" cy="244" r="22" />
        <circle cx="342" cy="244" r="24" />
        <circle cx="236" cy="250" r="16" />
        <circle cx="376" cy="250" r="17" />
        <path d="M222 246h170c14 0 14 24 0 24H222c-14 0-14-24 0-24z" />
      </g>
      {crowd(256, '#16304a', [30, 1.05], [58, 0.9], [84, 1.1], [136, 0.95], [162, 1.1])}
      {/* One of them sits on somebody's shoulders. */}
      <path d="M78 240V226c0-9 14-9 14 0v14zM80 217a5 5 0 1110 0 5 5 0 01-10 0z" fill="#16304a" />
    </>
  ),
  // Two walk on it, and home is small and blue.
  moon: (
    <>
      <path d="M0 0h480v300H0z" fill="#0a1128" />
      {stars(7, 60, 190)}
      <circle cx="96" cy="72" r="34" fill="#2f86c9" />
      <path
        d="M70 62c8-14 22-12 27-6s12 2 13 10-10 7-15 15-15 4-20-2-10-9-5-17zM104 86c7-4 15-1 15 3s-8 9-13 7-7-7-2-10z"
        fill="#4fae6a"
      />
      <path d="M96 38a34 34 0 010 68 48 48 0 000-68z" fill={INK} opacity=".5" />
      <path d="M0 196c60-24 110-6 170-16s130-26 190-8 90 2 120 6v122H0z" fill="#8f97ab" />
      <path d="M0 222c120-20 330-22 480 0v78H0z" fill="#c9cdd8" />
      <ellipse cx="90" cy="250" rx="42" ry="9" fill="#9da5b7" />
      <ellipse cx="250" cy="280" rx="30" ry="6" fill="#9da5b7" />
      {/* The lander, with its ladder. */}
      <g transform="translate(196 206)">
        <path
          d="M-24-20l-28 42M24-20l28 42M-60 22h18M42 22h18"
          stroke={PALE}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M-34-50h68l8 32h-84z" fill={GOLD} />
        <path d="M0-50h34l8 32H0z" fill="#b56a00" opacity=".5" />
        <path d="M-24-94h48l12 18-9 26h-54l-9-26z" fill={PALE} />
        <path d="M0-94h24l12 18-9 26H0z" fill="#000" opacity=".12" />
        <circle cy="-72" r="9" fill="#24508c" />
        <path d="M-5-18v40M5-18v40M-5-10H5M-5 0H5M-5 10H5" stroke="#5a6475" strokeWidth="2.500" />
      </g>
      <path d="M276 236v-96" stroke={PALE} strokeWidth="4" />
      <path d="M278 142h54v36h-54z" fill="#24508c" />
      <circle cx="305" cy="160" r="10" fill={GOLD} />
      {/* Somebody turns round for the photo. */}
      <g transform="translate(386 210)">
        <path d="M-30-26h60v64h-60z" fill="#9aa5b5" />
        <path d="M-26-12c0-14 12-20 26-20s26 6 26 20v66h-52z" fill={PALE} />
        <path d="M0-32c14 0 26 6 26 20v66H0z" fill="#000" opacity=".1" />
        <path
          d="M-26-8c-18 6-24 22-22 40l14 2c0-12 4-20 12-24zM26-8c22 0 38-22 40-44l-14-4C48-38 40-28 26-26z"
          fill={PALE}
        />
        <path d="M-22 50h19v34h-24zM3 50h19l5 34H3z" fill={PALE} />
        <path d="M-12 6h24v12h-24z" fill={RED} />
        <circle cy="-54" r="31" fill={PALE} />
        <rect x="-23" y="-73" width="46" height="37" rx="17" fill="#c98a12" />
        <path
          d="M-16-58c4-10 16-13 28-10"
          stroke="#fff3da"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <path d="M344 292c14-6 74-6 92 0" stroke="#8f97ab" strokeWidth="6" fill="none" />
    </>
  ),
  // The rover above the old river, on its own.
  mars: (
    <>
      <path d="M0 0h480v300H0z" fill="#8a4a3a" />
      <path d="M0 40c150-16 330-16 480 0v260H0z" fill="#b4694c" />
      <path d="M0 88c150-16 330-16 480 0v212H0z" fill="#d98d62" />
      <path d="M0 124c150-12 330-12 480 0v176H0z" fill="#efb584" />
      <circle cx="356" cy="72" r="26" fill="#ffe3b0" opacity=".35" />
      <circle cx="356" cy="72" r="13" fill="#fff6e2" />
      <circle cx="120" cy="38" r="2.600" fill="#fff" />
      <path
        d="M0 144l22-18h60l18 20 30 2 14-14h40l14 16h70l20-22h74l16 20 34 2 18-10h50v70H0z"
        fill="#a8553c"
      />
      <path d="M0 166c120-14 340-14 480 0v134H0z" fill="#c8623a" />
      {/* The river that is not there any more. */}
      <path
        d="M300 160c-46 10 50 18 0 32s-126 8-150 34 60 30 24 74h150c10-34-46-46-14-66s110-22 86-46-68-14-62-28z"
        fill="#8a3520"
      />
      <path
        d="M308 164c-34 12 60 18 14 34s-120 14-134 34 54 26 40 68"
        fill="none"
        stroke="#e59a6c"
        strokeWidth="3.500"
        opacity=".7"
      />
      <path
        d="M314 190c34 6 60 12 38 26s-86 20-94 44"
        fill="none"
        stroke="#5f2114"
        strokeWidth="4"
        opacity=".55"
      />
      <path d="M0 236c60-24 130-22 176 6 20 14 12 38 26 58H0z" fill="#e0753e" />
      <path d="M0 262c50-14 110-8 150 38H0z" fill="#b8492a" />
      <path d="M12 244l54-6M12 254l52-6" stroke="#8f3a24" strokeWidth="4" strokeDasharray="7 4" />
      <g transform="translate(112 214)">
        <path d="M-36 24l14-16h36l18 16" stroke={INK} strokeWidth="5" fill="none" />
        <path d="M-44-20h78l8 24h-92z" fill={PALE} />
        <path d="M-6-20h40l8 24H-6z" fill="#000" opacity=".1" />
        <path d="M-56-28l78-5v9l-78 5z" fill="#24508c" stroke={PALE} strokeWidth="1.500" />
        <path d="M24-20v-46" stroke={INK} strokeWidth="5" />
        <path d="M6-84h36v20H6z" fill={PALE} />
        <circle cx="18" cy="-74" r="5" fill={INK} />
        <circle cx="33" cy="-74" r="3.500" fill={INK} />
        <path
          d="M42-8l24-14 12 20"
          stroke={INK}
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        {[-36, -2, 32].map((x) => (
          <g key={x}>
            <circle cx={x} cy="24" r="14" fill={INK} />
            <circle cx={x} cy="24" r="5" fill="#9aa5b5" />
          </g>
        ))}
      </g>
    </>
  ),
  // One more dive.
  europa: (
    <>
      <path d="M0 0h480v300H0z" fill="#0a1128" />
      {stars(23, 50, 200)}
      <circle cx="318" cy="112" r="168" fill="#e9bf8c" />
      <g clipPath="url(#jc-jupiter)">
        <path
          d="M130 10c120 20 270 20 380 0v30c-120 18-270 18-380 0zM130 86c120 20 270 20 380 0v40c-120 18-270 18-380 0z"
          fill="#b1613b"
        />
        <path
          d="M130 56c120 14 270 14 380 0v14c-120 14-270 14-380 0zM130 150c120 20 270 20 380 0v22c-120 18-270 18-380 0z"
          fill="#d49a69"
        />
        <ellipse cx="404" cy="146" rx="30" ry="15" fill={RED} />
        <ellipse cx="404" cy="146" rx="17" ry="7.500" fill="#f0926d" />
        <path d="M430-60c70 90 70 260 0 350h90V-60z" fill={INK} opacity=".35" />
      </g>
      <clipPath id="jc-jupiter">
        <circle cx="318" cy="112" r="168" />
      </clipPath>
      <path d="M0 214c140-34 330-36 480-8v94H0z" fill="#dcecf4" />
      <path d="M0 246c140-22 330-24 480-6v60H0z" fill="#b9d6e6" />
      <path d="M0 278c150-14 330-14 480 0v22H0z" fill="#94bbd2" />
      <g fill="none" strokeLinecap="round">
        <path
          d="M-6 236c90-20 170 14 260-8s170-14 232-2M60 300c30-44 90-50 130-92M250 300c-10-40 60-60 90-104M380 300c-6-34 50-40 106-66M-6 280c70-24 130 0 200-20s120-4 180-24"
          stroke="#a85636"
          strokeWidth="4.500"
        />
        <path
          d="M-6 241c90-20 170 14 260-8s170-14 232-2M66 300c30-44 90-50 130-92"
          stroke="#f4fafd"
          strokeWidth="2"
        />
      </g>
    </>
  ),
};

/** The picture of a chapter. */
export function ChapterCard({
  chapter,
  built = false,
  className = '',
}: {
  chapter: ChapterInfo['key'];
  /** The whole story is told, and the ship of chapter 5 has really been there. */
  built?: boolean;
  className?: string;
}) {
  // Everybody plays the first chapter at once, so only the last page of the story shows it.
  const picture = chapter === 'orbit' && !built ? undefined : CARDS[chapter];
  return picture ? (
    <svg
      viewBox="0 0 480 300"
      preserveAspectRatio="xMidYMid slice"
      className={`chapter-card ${className}`}
      aria-hidden="true"
    >
      {picture}
      {chapter === 'europa' &&
        (built ? (
          ship('translate(214 112) rotate(-13) scale(3.9)')
        ) : (
          <ShipOutline at="translate(214 108) rotate(-13) scale(.86)" />
        ))}
    </svg>
  ) : null;
}
