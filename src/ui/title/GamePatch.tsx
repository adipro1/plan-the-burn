import { NEW_NAME } from '../../text/land.ts';

const GOLD = '#ffb71b';
const PALE = '#f4f7fb';
/** The way up: off the field, over the horizon, and out over the edge of the patch. */
const WAY = 'M112 306C118 190 206 104 366 170';
/** The field runs in rows towards the horizon. */
const at = (x: number, y: number) => `${String(x)} ${String(y)}`;
const ROWS = Array.from({ length: 9 }, (_, i) => {
  const [left, right] = [i - 4.5, i - 3.5];
  return `M${at(200 + left * 12, 226)}L${at(200 + right * 12, 226)}L${at(200 + right * 64, 340)}L${at(200 + left * 64, 340)}Z`;
});

/**
 * The mission patch of the game itself. `sewn` says how much of it is done, from 0 to 1: the
 * thread runs once around the edge while the picture and the letters come up.
 */
export function GamePatch({ sewn = 1 }: { sewn?: number }) {
  const letters = [...NEW_NAME];
  return (
    <svg
      viewBox="-6 -6 412 412"
      className="game-patch"
      style={{ '--sewn': sewn } as React.CSSProperties}
      role="img"
      aria-label={NEW_NAME}
    >
      <defs>
        <pattern id="gp-weave" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0H5M0 2.500H5" stroke="#000" strokeOpacity=".16" strokeWidth=".9" />
          <path d="M0 0V5" stroke="#fff" strokeOpacity=".05" strokeWidth=".9" />
        </pattern>
        <pattern
          id="gp-satin"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 1H4" stroke="#000" strokeOpacity=".2" strokeWidth="1" />
          <path d="M0 3H4" stroke="#fff" strokeOpacity=".12" strokeWidth="1" />
        </pattern>
        <path id="gp-arc" d="M200 200m-143 0a143 143 0 01286 0" />
        <clipPath id="gp-window">
          <circle cx="200" cy="200" r="130" />
        </clipPath>
        <mask id="gp-edge">
          <circle
            className="gp-run"
            cx="200"
            cy="200"
            r="189"
            pathLength="1"
            fill="none"
            stroke="#fff"
            strokeWidth="24"
          />
        </mask>
        <mask id="gp-rise">
          <rect className="gp-up" x="0" y="0" width="420" height="400" fill="#fff" />
        </mask>
      </defs>
      <circle cx="200" cy="200" r="190" fill="#14294a" />
      <circle cx="200" cy="200" r="190" fill="url(#gp-weave)" />
      {/* Chalk on the cloth, where the thread will go. */}
      <g className="gp-chalk" fill="none" stroke={PALE} strokeWidth="1.500" strokeDasharray="5 5">
        <circle cx="200" cy="200" r="130" />
        <path d={`${WAY}M72 226H328`} />
      </g>
      <g mask="url(#gp-rise)">
        <g clipPath="url(#gp-window)">
          <path d="M60 60h280v180H60z" fill="#1c5c9c" />
          <path d="M60 164c50-18 90 10 140-4s90-10 140 6v80H60z" fill="#3a8fd2" />
          <path d="M60 204c60-14 90 6 150-4s90-4 130 4v50H60z" fill="#86c9f2" />
          <circle cx="262" cy="222" r="36" fill={GOLD} />
          <path d="M60 226c30-14 60-16 92-6s60-4 96 2 60-10 92 0v30H60z" fill="#1e6b52" />
          {ROWS.map((row, i) => (
            <path key={row} d={row} fill={i % 2 ? '#57b877' : '#3f9a5e'} />
          ))}
          {/* The hall: the first thing that stands there. */}
          <path d="M138 236v-15q17-13 34 0v15z" fill={PALE} />
          <path d="M147 236v-10h16v10z" fill="#24508c" />
          <circle cx="200" cy="200" r="132" fill="url(#gp-satin)" />
        </g>
        <circle cx="200" cy="200" r="131" fill="none" stroke={PALE} strokeWidth="5" />
        <circle
          cx="200"
          cy="200"
          r="131"
          fill="none"
          stroke="#000"
          strokeOpacity=".3"
          strokeWidth="5"
          strokeDasharray="1.500 2.500"
        />
        <path d={WAY} fill="none" stroke="#0a1526" strokeOpacity=".35" strokeWidth="14" />
        <path d={WAY} fill="none" stroke={GOLD} strokeWidth="9" />
        <path
          d={WAY}
          fill="none"
          stroke="#7a4600"
          strokeOpacity=".55"
          strokeWidth="9"
          strokeDasharray="1.500 5"
        />
        {[70, 90, 110].map((angle) => (
          <path
            key={angle}
            transform={`rotate(${String(angle - 90)} 200 200) translate(200 358) scale(${angle === 90 ? '1.250' : '.95'})`}
            d="M0-11L3.200-3.600 11-3 5 2.200 7 10 0 5.800-7 10-5 2.200-11-3-3.200-3.600z"
            fill={GOLD}
          />
        ))}
      </g>
      <text className="gp-name" fill={PALE} textAnchor="middle">
        <textPath href="#gp-arc" startOffset="50%">
          {letters.map((letter, i) => (
            <tspan
              // The letters never change their places.
              key={`${letter}${String(i)}`}
              style={{ '--at': 0.25 + (0.6 * i) / letters.length } as React.CSSProperties}
            >
              {letter}
            </tspan>
          ))}
        </textPath>
      </text>
      <g mask="url(#gp-edge)">
        <circle cx="200" cy="200" r="190" fill="none" stroke={GOLD} strokeWidth="17" />
        <circle
          cx="200"
          cy="200"
          r="190"
          fill="none"
          stroke="#7a4600"
          strokeOpacity=".5"
          strokeWidth="17"
          strokeDasharray="1.700 3"
        />
      </g>
      {/* It has left the patch already. */}
      <g className="gp-craft" transform="translate(372 172) rotate(16) scale(1.650)">
        <path
          d="M-24-6.500h15V6.500h-15zM9-6.500h15V6.500H9z"
          fill="#24508c"
          stroke={PALE}
          strokeWidth="2"
        />
        <path d="M-19-6v12M-14-6v12M14-6v12M19-6v12" stroke={PALE} strokeWidth="1" />
        <path d="M-9.500-10.500h19v21h-19z" fill={PALE} />
        <path d="M-9.500-10.500h19v6h-19z" fill={GOLD} />
        <path d="M-1.200-18h2.400v8h-2.400z" fill={PALE} />
        <circle cy="-19" r="3.200" fill="#d8432f" />
      </g>
      {/* The needle pulls the thread. */}
      <g className="gp-needle">
        <path d="M200 10L236 1" stroke={PALE} strokeWidth="4" strokeLinecap="round" />
        <path d="M205 8.700l9-2.200" stroke="#14294a" strokeWidth="1.500" />
      </g>
    </svg>
  );
}
