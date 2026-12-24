import type { ReactNode } from 'react';
import { ENGINES, NOSES, WIDTHS } from '../../data/company/rockets.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { placesOf } from '../../render/rocket/engines.ts';

/**
 * Small drawings of rockets for the cards, in the sizes of the rules: 1 unit is 1 cm, the ground is
 * at 0 and everything stands on it. The part that the card is about is lit, the rest stays quiet.
 */
type Lit = 'nose' | 'tank' | 'engine' | 'fins' | 'all';

const n = (value: number) => value.toFixed(1);

/** The side of a rocket. Its foot is at the origin, and up is minus. */
export function RocketDrawing({ plan, lit = 'all' }: { plan: RocketPlan; lit?: Lit }) {
  const parts: ReactNode[] = [];
  const on = (part: Lit) => (lit === 'all' || lit === part ? 'lit' : undefined);
  let y = 0;
  let half = 60;
  plan.stages.forEach(({ engine, count, width, tank }, i) => {
    const { nozzle = 0.3, length = 0.8 } = ENGINES[engine] ?? {};
    half = WIDTHS[width].across * 50;
    const [wide, long, top] = [nozzle * 50, length * 100, tank * 100];
    const shown = Math.min(count, 3);
    for (let k = 0; k < shown; k++) {
      const x = (k - (shown - 1) / 2) * wide * 2.05;
      parts.push(
        <path
          key={`${String(i)} ${String(k)}`}
          className="rk-engine"
          data-lit={on('engine')}
          d={`M${n(x - wide * 0.35)} ${n(y - long)}h${n(wide * 0.7)}L${n(x + wide)} ${n(y)}H${n(x - wide)}z`}
        />,
      );
    }
    y -= long;
    if (i === 0 && plan.fins)
      parts.push(
        <path
          key="fins"
          className="rk-fin"
          data-lit={on('fins')}
          d={[-1, 1]
            .map(
              (side) =>
                `M${n(side * half)} ${n(y - 78)}L${n(side * (half + 58))} ${n(y - 18)}V${n(y + 22)}L${n(side * half)} ${n(y + 6)}z`,
            )
            .join('')}
        />,
      );
    parts.push(
      <path
        key={`tank ${String(i)}`}
        className="rk-tank"
        data-lit={on('tank')}
        d={`M${n(-half)} ${n(y)}v${n(-top)}h${n(half * 2)}v${n(top)}z`}
      />,
      <path
        key={`band ${String(i)}`}
        className="rk-band"
        data-lit={on('tank')}
        d={`M${n(-half)} ${n(y - top * 0.86)}h${n(half * 2)}v${n(Math.min(24, top * 0.12))}H${n(-half)}z`}
      />,
    );
    y -= top;
  });
  const long = (NOSES[plan.nose]?.length ?? 2) * 100;
  parts.push(
    <path
      key="nose"
      className="rk-nose"
      data-lit={on('nose')}
      d={`M${n(-half)} ${n(y)}C${n(-half)} ${n(y - long * 0.45)} ${n(-half * 0.42)} ${n(y - long * 0.82)} 0 ${n(y - long)}C${n(half * 0.42)} ${n(y - long * 0.82)} ${n(half)} ${n(y - long * 0.45)} ${n(half)} ${n(y)}z`}
    />,
  );
  return <g className="rk-drawing">{parts}</g>;
}

/** The engines as somebody sees them who lies under the rocket. */
export function EnginesFromBelow({
  engine,
  count,
  across,
}: {
  engine: string;
  count: number;
  across: number;
}) {
  const { nozzle = 0.3 } = ENGINES[engine] ?? {};
  const { places, scale } = placesOf(count, across / 2 - 0.03, nozzle / 2);
  const r = (nozzle / 2) * scale;
  return (
    <svg viewBox="-0.66 -0.66 1.32 1.32" className="rk-below" aria-hidden="true">
      <circle r={0.6} className="rk-plate" />
      {places.map(([x, z]) => (
        <g
          key={`${String(x)} ${String(z)}`}
          transform={`translate(${x.toFixed(3)} ${z.toFixed(3)})`}
        >
          <circle r={r} className="rk-bell" />
          <circle r={r * 0.62} className="rk-throat" />
        </g>
      ))}
    </svg>
  );
}
