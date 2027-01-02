import { memo, type ReactNode } from 'react';
import { type Place, PLACE_KEYS, PLACES } from '../../../game/company/europa/tour.ts';

const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const n = (value: number) => value.toFixed(1);
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** A double ridge: two dark walls with a bright valley between them, in the low light of the Sun. */
function Ridge({ d, wide }: { d: string; wide: number }) {
  return (
    <g {...line}>
      <path
        d={d}
        stroke="#7d9cb4"
        strokeWidth={wide * 1.7}
        transform={`translate(${n(wide * 0.5)} ${n(wide * 0.6)})`}
        opacity=".55"
      />
      <path d={d} stroke="#a9653f" strokeWidth={wide * 1.35} opacity=".8" />
      <path d={d} stroke="#7a4127" strokeWidth={wide * 0.8} />
      <path d={d} stroke="#f2f4f2" strokeWidth={wide * 0.28} />
    </g>
  );
}

function Crack({ seed }: { seed: number }) {
  const bend = (seeded(seed) - 0.5) * 70;
  const at = 90 + (seeded(seed + 1) - 0.5) * 40;
  return (
    <>
      <Ridge
        d={`M-20 ${n(at + 62)}Q100 ${n(at + bend)} 190 ${n(at - 6)}T340 ${n(at - 70)}`}
        wide={22}
      />
      <Ridge d={`M40 -10Q${n(90 + bend)} 80 120 210`} wide={7} />
      <Ridge d={`M-10 ${n(at - 62)}Q150 ${n(at - 30 + bend * 0.4)} 330 ${n(at + 74)}`} wide={4.5} />
    </>
  );
}

function Broken({ seed }: { seed: number }) {
  const rafts: ReactNode[] = [];
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 7; i++) {
      const k = seed + j * 11 + i;
      if (seeded(k + 900) < 0.16) continue;
      const size = 15 + seeded(k) * 15;
      const x = i * 52 + (j % 2) * 24 - 6 + (seeded(k + 30) - 0.5) * 20;
      const y = j * 46 + 6 + (seeded(k + 60) - 0.5) * 16;
      const corners = 4 + Math.floor(seeded(k + 90) * 3);
      const shape = Array.from({ length: corners }, (_corner, c) => {
        const angle = (c / corners) * Math.PI * 2 + seeded(k + c + 120) * 0.7;
        const far = size * (0.85 + seeded(k + c + 150) * 0.5);
        return `${n(x + Math.cos(angle) * far * 1.15)} ${n(y + Math.sin(angle) * far * 0.8)}`;
      }).join('L');
      rafts.push(
        <g key={`${String(i)} ${String(j)}`}>
          <path d={`M${shape}z`} fill="#4e2f22" opacity=".5" transform="translate(4 5)" />
          <path d={`M${shape}z`} fill={seeded(k + 200) > 0.4 ? '#e6eff5' : '#cfdfe9'} />
          <path
            d={`M${n(x - size * 0.6)} ${n(y + 4)}L${n(x + size * 0.6)} ${n(y - 5)}`}
            stroke="#a9795a"
            strokeWidth="1.800"
            opacity=".6"
          />
        </g>,
      );
    }
  return (
    <>
      <path d="M0 0h320v200H0z" fill="#9a6547" />
      <path d="M0 0h320v200H0z" fill="#b88a6b" opacity=".4" />
      {rafts}
    </>
  );
}

function Plain({ seed }: { seed: number }) {
  return (
    <>
      <g fill="#c9dbe7" opacity=".8">
        {Array.from({ length: 7 }, (_, i) => (
          <ellipse
            key={i}
            cx={n(seeded(seed + i) * 320)}
            cy={n(seeded(seed + i + 20) * 200)}
            rx={n(40 + seeded(seed + i + 40) * 60)}
            ry={n(8 + seeded(seed + i + 60) * 16)}
          />
        ))}
      </g>
      <g stroke="#b98d70" {...line} opacity=".6">
        {Array.from({ length: 4 }, (_, i) => (
          <path
            key={i}
            d={`M-10 ${n(seeded(seed + i + 80) * 200)}Q160 ${n(seeded(seed + i + 90) * 200)} 330 ${n(seeded(seed + i + 100) * 200)}`}
            strokeWidth={n(1 + seeded(seed + i + 110) * 2)}
          />
        ))}
      </g>
    </>
  );
}

const GROUND = { crack: Crack, broken: Broken, plain: Plain } as const;

/** A place as the ship sees it on its way past: 320 by 200, always the same for the same place. */
export const Terrain = memo(function Terrain({ place }: { readonly place: Place }) {
  const Ground = GROUND[PLACES[place].kind];
  return (
    <svg
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid slice"
      className="eu-terrain"
      aria-hidden="true"
    >
      <path d="M0 0h320v200H0z" fill="#dce9f1" />
      <Ground seed={(PLACE_KEYS.indexOf(place) + 1) * 37} />
      <path d="M0 0h320v200H0z" fill="url(#eu-dusk)" />
      <linearGradient id="eu-dusk" x1="0" y1="0" x2="1" y2=".6">
        <stop offset=".45" stopColor="#0c1830" stopOpacity="0" />
        <stop offset="1" stopColor="#0c1830" stopOpacity=".5" />
      </linearGradient>
    </svg>
  );
});

/**
 * The last picture of the radar: ice, line by line, and water under it. The dark is no mistake, and
 * the little thing in it is not explained anywhere.
 */
export const Deep = memo(function Deep({
  sharp,
  thing = false,
  marked = false,
}: {
  readonly sharp: number;
  /** Only the real picture has it. */
  readonly thing?: boolean;
  /** Somebody has put a ring round it, with a red pen. */
  readonly marked?: boolean;
}) {
  const rows = 34;
  return (
    <svg
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid slice"
      className="eu-terrain"
      aria-hidden="true"
    >
      <path d="M0 0h320v200H0z" fill="#06101f" />
      <g {...line} stroke="#9fd4f2">
        {Array.from({ length: rows }, (_, j) => {
          const y = 10 + j * 3.7;
          const d = Array.from({ length: 41 }, (_point, i) => {
            const x = i * 8;
            const wave =
              Math.sin(x * 0.021 + j * 0.16) * 5 + (seeded(i + j * 50) - 0.5) * (5.5 - sharp * 3.5);
            return `${String(x)} ${n(y + wave)}`;
          }).join('L');
          return (
            <path
              key={j}
              d={`M${d}`}
              strokeWidth={j === 0 || j === rows - 1 ? 2.6 : 1}
              opacity={j === 0 || j === rows - 1 ? 1 : (0.2 + 0.5 * seeded(j + 7)).toFixed(2)}
            />
          );
        })}
      </g>
      {thing && (
        <circle cx="212" cy="172" r="2" fill="#d9eefb" opacity={(0.35 + sharp * 0.5).toFixed(2)} />
      )}
      {marked && (
        <path
          d="M200 170q2-13 15-12t11 14q-3 13-15 12t-12-15q3-8 9-11"
          fill="none"
          stroke="#e0584a"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
});
