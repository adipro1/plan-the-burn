import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { ROCKET_GOALS } from '../../data/company/rockets.ts';
import { bodyOf, goalOf } from '../../game/company/rocket/design.ts';
import type { RocketTask } from '../../game/company/rocket/agency.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import type { RocketLook } from '../../game/company/rocket/workshop.ts';
import { flyRocket } from '../../sim/rocketAscent.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { kg, kmPerHour } from '../format.ts';
import { orbitLine } from './orbitLine.ts';
import { STARS } from './stars.ts';

/** m/s of a round orbit just above the air. What is missing is measured against it. */
const ORBIT_SPEED = 7800;

/** What a place for something else in this panel gets to know: the kg that are free. */
export type SeatsSlot = ComponentType<{ readonly free: number }>;

/** A number that runs to its new value and never goes through React on the way. */
function Running({ value, say }: { value: number; say: (value: number) => string }) {
  const box = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  // What React knows stays the first value, so that it never writes over a running number.
  const [first] = useState(() => say(value));
  useEffect(() => {
    const from = shown.current;
    const start = performance.now();
    const time = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 420;
    let frame = requestAnimationFrame(function step(now) {
      const f = Math.min(1, Math.max(0, now - start) / time);
      shown.current = from + (value - from) * (1 - (1 - f) ** 3);
      if (box.current) box.current.textContent = say(shown.current);
      if (f < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, say]);
  return <span ref={box}>{first}</span>;
}

/**
 * The way round the Earth. The line comes from the calculated flight: it closes, or it bends back
 * into the sea. Above it is what the rocket can carry there, against what has to go up.
 */
export function Orbit({
  plan,
  task,
  look,
  dream,
  waits,
  seats: Seats,
}: {
  plan: RocketPlan;
  task: RocketTask;
  look: RocketLook;
  /** It would fly, but the agency cannot build it yet. */
  dream: boolean;
  /** The player is still choosing where to begin, so nothing is judged. */
  waits: boolean;
  seats?: SeatsSlot | undefined;
}) {
  const { flight, lean, carries } = look;
  const { payload, goal } = task;
  // The line needs one more flight, with every point of it. It may come a picture later than the click.
  const wanted = useDeferredValue(
    useMemo(
      () => (!flight || lean === undefined ? null : { plan, payload, goal, flight, lean }),
      [plan, payload, goal, flight, lean],
    ),
  );
  const picture = useMemo(() => {
    if (!wanted) return null;
    const body = bodyOf(wanted.plan, wanted.payload);
    const flown = flyRocket(body, goalOf(wanted.goal), wanted.lean, { record: true });
    return orbitLine(flown, ROCKET_GOALS[wanted.goal]);
  }, [wanted]);
  const good = flight?.delivered ?? false;
  const early = flight !== null && ['no-liftoff', 'tipped-over', 'broke-up'].includes(flight.end);
  const most = flight && !early ? Math.max(0, Math.floor(carries)) : 0;
  // The estimate and the flight may differ by a kilogram. The flight is right.
  const load = good ? Math.max(most, Math.ceil(payload)) : Math.min(most, Math.ceil(payload) - 1);
  const free = load - Math.ceil(payload);
  const missing = good || !flight || early ? 0 : Math.max(1, -flight.margin);
  const share = !flight || early ? 0 : Math.max(0.02, 1 - missing / ORBIT_SPEED);
  const words = text.orbit;
  const title = words.title(words.goals[goal] ?? '');
  return (
    <section
      className="rk-climb rk-orbit land-sheet"
      aria-label={title}
      data-dream={dream ? '' : undefined}
      data-good={good ? '' : undefined}
    >
      <header>
        <h2>{title}</h2>
        <p
          className="rk-peak"
          data-state={waits ? 'dream' : good ? (dream ? 'dream' : 'space') : 'bad'}
          aria-live="polite"
        >
          <Running value={Math.max(0, load)} say={kg} />
        </p>
        <dl>
          <dt>{words.needs}</dt>
          <dd>{kg(Math.ceil(payload))}</dd>
          {!waits && (
            <>
              <dt>{free >= 0 ? words.free : words.short}</dt>
              <dd data-state={free >= 0 ? 'good' : 'bad'}>{kg(Math.abs(free))}</dd>
            </>
          )}
        </dl>
        {Seats && free > 0 && <Seats free={free} />}
      </header>
      <div className="rk-round">
        <svg
          className="rk-stars"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {STARS.map(({ x, y, r }) => (
            <ellipse key={x} cx={x} cy={y * 1.6} rx={r * 0.62} ry={r * 0.36} />
          ))}
        </svg>
        {picture ? (
          <Way picture={picture} good={wanted?.flight.delivered ?? false} />
        ) : (
          <Way picture={EMPTY} good={false} />
        )}
        <div className="rk-speed" data-state={good ? 'good' : 'bad'} hidden={waits}>
          <span>{words.speed}</span>
          <div className="ws-bar">
            <div style={{ width: `${String(share * 100)}%` }} />
          </div>
          <b>
            {good
              ? words.enough
              : missing > 0
                ? words.slow(kmPerHour(missing / 1000))
                : text.up.none}
          </b>
        </div>
      </div>
    </section>
  );
}

const EMPTY: ReturnType<typeof orbitLine> = {
  earth: { r: 66, x: 0, y: 0 },
  climb: '',
  round: null,
  wanted: 'M0-85A85 85 0 010 85A85 85 0 010-85z',
  steps: [],
  end: [0, -66],
};

function Way({ picture, good }: { picture: ReturnType<typeof orbitLine>; good: boolean }) {
  const { earth, climb, round, wanted, steps, end } = picture;
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  return (
    <svg viewBox="-100 -100 200 200" className="rk-way" aria-hidden="true">
      <g
        transform={`translate(${String(earth.x)} ${String(earth.y)}) scale(${String(earth.r / 58)})`}
      >
        <circle r="63" className="rk-air" />
        <circle r="60" className="rk-air" />
        <circle r="58" className="rk-ocean" />
        {/* The island with the pad is at the top. */}
        <path
          className="rk-lands"
          d="M-9-56.500c5-1.800 13-1.800 18 0 1 3-3 5-7 4.500s-11-1-11-4.500zM24-40c8-3 17 2 20 9s-3 9-9 8-6 6-11 5-9-7-8-12 3-8 8-10zM36 6c7-2 14 3 13 11s-7 17-14 18-8-7-6-13 1-14 7-16zM-42-24c8-5 18-3 20 4s-5 9-7 15-8 9-14 6-9-9-8-14 4-8 9-11zM-22 14c9-3 20 1 21 9s-6 11-9 17-11 9-17 4-10-12-7-19 6-9 12-11zM6 38c6-2 11 2 10 7s-8 6-12 4-3-9 2-11z"
        />
        <path
          className="rk-night"
          d="M0-58A58 58 0 010 58 74 74 0 000-58z"
          transform="rotate(38)"
        />
      </g>
      <path d={wanted} className="rk-wanted" />
      {round && (
        <path
          key={`round ${round}`}
          d={round}
          pathLength="1"
          className="rk-ring-line"
          data-good={good || undefined}
        />
      )}
      {climb && <path key={climb} d={climb} pathLength="1" className="rk-climb-line" />}
      {steps.map(([x, y]) => (
        <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r="2" className="rk-step" />
      ))}
      {round && good && !calm && (
        <g key={`craft ${round}`} className="rk-craft">
          <path d="M-7-2.200h4.600v4.400H-7zM2.400-2.200H7v4.400H2.400z" className="rk-wing" />
          <path d="M-2-3h4v6h-4z" />
          <animateMotion dur="9s" repeatCount="indefinite" rotate="auto" path={round} />
        </g>
      )}
      {climb && !round && (
        <path
          key={`splash ${climb}`}
          className="rk-splash"
          transform={`translate(${String(end[0])} ${String(end[1])})`}
          d="M-4-4l8 8M4-4l-8 8"
        />
      )}
    </svg>
  );
}
