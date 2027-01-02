import { memo, useEffect, useRef } from 'react';
import { ROUND_DAYS } from '../../../data/company/europa.ts';
import { europaRoomText } from '../../../text/europa-room.ts';
import { paintJupiter } from './paintIce.ts';

const text = europaRoomText.tour;
const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Stars, and Jupiter behind everything. While the ship goes round, the eye steps far back. */
export const Sky = memo(function Sky({ away }: { readonly away: boolean }) {
  const planet = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (planet.current) paintJupiter(planet.current);
  }, []);
  return (
    <div className="eu-sky" data-away={away || undefined} aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 240 }, (_, i) => {
          const bright = seeded(i + 40) ** 3;
          return (
            <circle
              key={i}
              cx={(seeded(i) * 1600).toFixed(1)}
              cy={(seeded(i + 500) * 900).toFixed(1)}
              r={(0.5 + bright * 1.3).toFixed(2)}
              fill={seeded(i + 77) > 0.7 ? '#ffe2c4' : '#cde2ff'}
              opacity={(0.16 + bright * 0.75).toFixed(2)}
            />
          );
        })}
      </svg>
      <canvas ref={planet} width={1100} height={1100} className="eu-jupiter" />
    </div>
  );
});

/** The long loop round Jupiter, seen from above and a little from the side. Its near end is Europa. */
const LOOP = { a: 330, e: 0.72, lean: 0.42 } as const;
const B = LOOP.a * Math.sqrt(1 - LOOP.e ** 2) * LOOP.lean;
/** From Jupiter, with the nearest point on the left. */
function onLoop(day: number): readonly [number, number] {
  const mean = (Math.PI * 2 * day) / ROUND_DAYS;
  // Kepler's equation. It is fast near Jupiter and slow far out, as it really is.
  let angle = mean;
  for (let i = 0; i < 12; i++)
    angle -= (angle - LOOP.e * Math.sin(angle) - mean) / (1 - LOOP.e * Math.cos(angle));
  return [-LOOP.a * (Math.cos(angle) - LOOP.e), B * Math.sin(angle)];
}

/** The round that takes the quiet week. Every day is one step on it. */
export function Orbit({ day }: { readonly day: number }) {
  const [x, y] = onLoop(day);
  const near = LOOP.a * (1 - LOOP.e);
  return (
    <div className="eu-orbit">
      <svg viewBox="-300 -210 1000 420" aria-hidden="true">
        <ellipse
          cx={LOOP.a * LOOP.e}
          rx={LOOP.a}
          ry={B}
          fill="none"
          stroke="#d9eefb"
          strokeWidth="2"
          strokeDasharray="2 9"
          strokeLinecap="round"
          opacity=".7"
        />
        <ellipse
          rx={near}
          ry={near * LOOP.lean}
          fill="none"
          stroke="#9fb9cf"
          strokeWidth="1.400"
          opacity=".5"
        />
        {/* Europa is there again when the ship comes back. */}
        <circle cx={-near} r="8" fill="#eef4f8" />
        <path
          d={`M${String(-near - 6)} -3l10 7M${String(-near - 2)} 6l6-11`}
          stroke="#a9653f"
          strokeWidth="1.500"
        />
        <g
          className="eu-orbit-ship"
          style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}
        >
          <path d="M-3.500-17h7v11h-7zM-3.500 6h7v11h-7z" fill="#7fb4ff" />
          <circle r="5.500" fill="#fff" />
        </g>
      </svg>
      <p>
        <b className="title">{text.away}</b>
        <span>{text.dayOf(Math.min(ROUND_DAYS, Math.max(1, Math.round(day))), ROUND_DAYS)}</span>
      </p>
    </div>
  );
}
