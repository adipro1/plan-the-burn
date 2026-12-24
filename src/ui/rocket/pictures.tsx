import type { ReactNode } from 'react';
import { BOOSTERS, ENGINES, NOSES, WIDTHS } from '../../data/company/rockets.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { placesOf } from '../../render/rocket/engines.ts';

/**
 * Small drawings of rockets for the cards, in the sizes of the rules: 1 unit is 1 cm, the ground is
 * at 0 and everything stands on it. The part that the card is about is lit, the rest stays quiet.
 */
type Lit = 'nose' | 'tank' | 'engine' | 'fins' | 'boosters' | 'stage' | 'all';

const n = (value: number) => value.toFixed(1);

/** The side of a rocket. Its foot is at the origin, and up is minus. */
export function RocketDrawing({
  plan,
  lit = 'all',
  at,
}: {
  plan: RocketPlan;
  lit?: Lit;
  /** Only this stage is lit, counted from 0. */
  at?: number;
}) {
  const parts: ReactNode[] = [];
  const on = (part: Lit, stage?: number) =>
    lit === 'all' ||
    ((lit === part || (lit === 'stage' && stage !== undefined)) &&
      (stage === undefined || at === undefined || at === stage))
      ? 'lit'
      : undefined;
  const front: ReactNode[] = [];
  let y = 0;
  let half = 60;
  const strap = plan.booster && BOOSTERS[plan.booster.kind];
  if (strap) {
    const [wide, long] = [strap.across * 50, strap.length * 100];
    const middle = WIDTHS[plan.stages[0]?.width ?? 'slim'].across * 50 + wide + 8;
    const shape = (x: number) =>
      `M${n(x - wide)} -34V${n(-long + wide * 3)}Q${n(x - wide)} ${n(-long + wide)} ${n(x)} ${n(-long)}Q${n(x + wide)} ${n(-long + wide)} ${n(x + wide)} ${n(-long + wide * 3)}V-34zM${n(x - wide * 0.4)} -34h${n(wide * 0.8)}l${n(wide * 0.3)} 24h${n(-wide * 1.4)}z`;
    const add = (key: string, places: readonly number[], list: ReactNode[]) =>
      list.push(
        <path
          key={key}
          className="rk-booster"
          data-lit={on('boosters')}
          d={places.map(shape).join('')}
        />,
      );
    add('boosters', [-middle, middle], parts);
    // Two of four stand in front of the rocket, seen a little from the side.
    if (plan.booster?.count === 4) add('front', [-middle * 0.42, middle * 0.42], front);
  }
  plan.stages.forEach(({ engine, count, width, tank }, i) => {
    const { nozzle = 0.3, length = 0.8 } = ENGINES[engine] ?? {};
    const below = half;
    half = WIDTHS[width].across * 50;
    const [wide, long, top] = [nozzle * 50, length * 100, tank * 100];
    if (i === 0) {
      const shown = Math.min(count, 3);
      const room = Math.min(wide * 2.05, (half * 2 - wide * 2) / Math.max(1, shown - 1));
      for (let k = 0; k < shown; k++) {
        const x = (k - (shown - 1) / 2) * room;
        parts.push(
          <path
            key={`${String(i)} ${String(k)}`}
            className="rk-engine"
            data-lit={on('engine', i)}
            d={`M${n(x - wide * 0.35)} ${n(y - long)}h${n(wide * 0.7)}L${n(x + wide)} ${n(y)}H${n(x - wide)}z`}
          />,
        );
      }
    } else {
      // The engine of an upper stage sits inside the ring that carries it.
      const ring = long + 20;
      parts.push(
        <path
          key={`ring ${String(i)}`}
          className="rk-ring"
          data-lit={on('engine', i)}
          d={`M${n(-below)} ${n(y)}L${n(-half)} ${n(y - ring)}H${n(half)}L${n(below)} ${n(y)}z`}
        />,
      );
      y -= 20;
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
                `M${n(side * half)} ${n(y - half * 1.3)}L${n(side * half * 1.97)} ${n(y - half * 0.3)}V${n(y + half * 0.37)}L${n(side * half)} ${n(y + 6)}z`,
            )
            .join('')}
        />,
      );
    parts.push(
      <path
        key={`tank ${String(i)}`}
        className="rk-tank"
        data-lit={on('tank', i)}
        d={`M${n(-half)} ${n(y)}v${n(-top)}h${n(half * 2)}v${n(top)}z`}
      />,
      <path
        key={`band ${String(i)}`}
        className="rk-band"
        data-lit={on('tank', i)}
        d={`M${n(-half)} ${n(y - top * 0.86)}h${n(half * 2)}v${n(Math.min(24, top * 0.12))}H${n(-half)}z`}
      />,
    );
    y -= top;
  });
  const nose = NOSES[plan.nose];
  const long = (nose?.length ?? 2) * 100;
  const wide = Math.max(half, (nose?.across ?? 0) * 50);
  const curve = `C${n(-wide)} ${n(-long * 0.3)} ${n(-wide * 0.42)} ${n(-long * 0.42)} 0 ${n(-long * 0.62)}C${n(wide * 0.42)} ${n(-long * 0.42)} ${n(wide)} ${n(-long * 0.3)} ${n(wide)} 0`;
  parts.push(
    <path
      key="nose"
      className="rk-nose"
      data-lit={on('nose')}
      d={
        nose?.opens
          ? // Straight sides first, wider than the stage below if it has to be.
            `M${n(-half)} ${n(y)}L${n(-wide)} ${n(y - (wide - half) * 1.6 - 8)}V${n(y - long * 0.38)}${shift(curve, y - long * 0.38)}V${n(y - (wide - half) * 1.6 - 8)}L${n(half)} ${n(y)}z`
          : `M${n(-half)} ${n(y)}C${n(-half)} ${n(y - long * 0.45)} ${n(-half * 0.42)} ${n(y - long * 0.82)} 0 ${n(y - long)}C${n(half * 0.42)} ${n(y - long * 0.82)} ${n(half)} ${n(y - long * 0.45)} ${n(half)} ${n(y)}z`
      }
    />,
  );
  return (
    <g className="rk-drawing">
      {parts}
      {front}
    </g>
  );
}

/** Moves a line of `C` points, whose every second number is a height. */
const shift = (line: string, by: number) => {
  let at = 0;
  return line.replace(/-?\d+(?:\.\d+)?/g, (value) =>
    at++ % 2 === 0 ? value : n(Number(value) + by),
  );
};

/** m from the ground to the tip, as it is drawn. */
export function heightOf({ stages, nose }: RocketPlan): number {
  return stages.reduce(
    (sum, { engine, tank }, i) => sum + tank + (ENGINES[engine]?.length ?? 0.8) + (i > 0 ? 0.2 : 0),
    NOSES[nose]?.length ?? 2,
  );
}
/** m to the left and to the right of the axis. */
export function reachOf({ stages, booster, fins, nose }: RocketPlan): number {
  const half = WIDTHS[stages[0]?.width ?? 'slim'].across / 2;
  const strap = booster && BOOSTERS[booster.kind];
  return Math.max(
    strap ? half + strap.across + 0.08 : fins ? half * 1.97 : half,
    (NOSES[nose]?.across ?? 0) / 2,
  );
}

/** A whole rocket on a card. `room` is the largest rocket that has to fit in the same size. */
export function RocketPicture({
  plan,
  room = plan,
  lit,
  at,
}: {
  plan: RocketPlan;
  room?: RocketPlan;
  lit?: Lit;
  at?: number;
}) {
  const high = Math.max(heightOf(plan), heightOf(room)) * 100 + 30;
  const wide = Math.max(reachOf(plan), reachOf(room)) * 200 + 20;
  return (
    <svg
      viewBox={`${n(-wide / 2)} ${n(-high)} ${n(wide)} ${n(high + 10)}`}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <RocketDrawing plan={plan} {...(lit && { lit })} {...(at !== undefined && { at })} />
    </svg>
  );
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
  const edge = Math.max(across / 2, r);
  const box = [-1.1, -1.1, 2.2, 2.2].map((one) => (one * edge).toFixed(3)).join(' ');
  return (
    <svg viewBox={box} className="rk-below" aria-hidden="true">
      <circle r={across / 2} className="rk-plate" />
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

/** A tank from above, beside the widest one that there is. */
export function TankFromAbove({ across, widest }: { across: number; widest: number }) {
  const half = (widest / 2) * 1.08;
  return (
    <svg
      viewBox={`${String(-half)} ${String(-half)} ${String(half * 2)} ${String(half * 2)}`}
      className="rk-above"
      aria-hidden="true"
    >
      <circle r={widest / 2} className="rk-widest" />
      <circle r={across / 2} className="rk-bell" />
      <circle r={across * 0.42} className="rk-lid" />
    </svg>
  );
}
