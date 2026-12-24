import { useEffect, useRef } from 'react';
import { SPACE } from '../../data/company/rockets.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { km } from '../format.ts';
import { RocketDrawing } from './pictures.tsx';

/** The top of the picture, km. Low places get more room, because the first rockets stay there. */
const TOP = 900;
const share = (height: number) => Math.sqrt(Math.max(0, height) / TOP);
const percent = (value: number) => `${(value * 100).toFixed(2)}%`;

const MARKS = [
  { height: 11, name: text.up.airliner },
  { height: 400, name: text.up.station },
] as const;

/** A place in the picture, always the same for the same star. */
const STARS = Array.from({ length: 46 }, (_, i) => {
  const [a, b] = [(i * 0.618034) % 1, (i * 0.754878 + 0.31) % 1];
  return { x: a * 100, y: b * 62, r: 0.5 + ((i * 7) % 5) * 0.16 };
});

/**
 * The way up, from the pad past the clouds into space. The rocket in the picture moves on a spring
 * and never through React.
 */
export function Climb({
  peak,
  fallen,
  wanted,
  best,
  plan,
}: {
  /** km, or null for a rocket that cannot fly at all. */
  peak: number | null;
  /** It falls over beside the pad. */
  fallen: boolean;
  /** km that the job asks for, or 0. */
  wanted: number;
  /** km, the highest own rocket so far. */
  best: number;
  plan: RocketPlan;
}) {
  const box = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const now = useRef({ at: 0, speed: 0 });
  const aim = peak ?? 0;
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = (time: number) => {
      const spring = now.current;
      const seconds = Math.min(0.05, (time - last) / 1000);
      last = time;
      const goal = share(aim);
      for (let i = 0; i < 4; i++) {
        spring.speed =
          (spring.speed + ((goal - spring.at) * 70 * seconds) / 4) * Math.exp((-11 * seconds) / 4);
        spring.at += (spring.speed * seconds) / 4;
      }
      const there = Math.abs(goal - spring.at) < 0.0004 && Math.abs(spring.speed) < 0.002;
      if (there || calm) Object.assign(spring, { at: goal, speed: 0 });
      box.current?.style.setProperty('--peak', percent(Math.max(0, spring.at)));
      if (number.current)
        number.current.textContent = km(there || calm ? aim : Math.max(0, spring.at) ** 2 * TOP);
      if (!there && !calm) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [aim]);
  const reached = wanted > 0 ? aim >= wanted : aim >= SPACE;
  return (
    <section className="rk-climb land-sheet" aria-label={text.up.title}>
      <header>
        <h2>{text.up.title}</h2>
        <p
          className="rk-peak"
          data-state={peak === null || fallen ? 'bad' : reached ? 'space' : undefined}
          aria-live="polite"
        >
          {peak === null ? text.up.none : <span ref={number}>{km(aim)}</span>}
        </p>
      </header>
      <div ref={box} className="rk-sky">
        <svg
          className="rk-stars"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {STARS.map(({ x, y, r }) => (
            <ellipse key={x} cx={x} cy={y} rx={r * 0.62} ry={r * 0.24} />
          ))}
        </svg>
        <svg className="rk-clouds" viewBox="0 0 200 70" aria-hidden="true">
          <path d="M-8 44c4-13 20-15 27-6 6-11 25-10 28 3 12-3 19 6 17 13H-8zM118 28c3-9 15-10 20-3 6-9 21-6 22 4 9-1 14 5 13 11h-55c-3-4-3-8 0-12zM150 62c3-8 14-9 18-3 6-8 19-5 20 3 8-1 14 2 16 8h-54z" />
        </svg>
        <svg
          className="rk-ground"
          viewBox="0 0 200 26"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 9h200v17H0z" className="rk-sea" />
          <path d="M0 26V13c22-6 40-9 62-8 28 1 46 6 58 10l24 11z" className="rk-land" />
        </svg>
        <div
          className="rk-space"
          data-wanted={wanted === SPACE ? '' : undefined}
          data-reached={aim >= SPACE ? '' : undefined}
          style={{ bottom: percent(share(SPACE)) }}
        >
          <span>{text.up.space}</span>
          <b>{wanted === SPACE ? text.up.wanted : km(SPACE)}</b>
        </div>
        {MARKS.map(({ height, name }) => (
          <div key={name} className="rk-mark" style={{ bottom: percent(share(height)) }}>
            <span>{name}</span>
            <b>{km(height)}</b>
          </div>
        ))}
        {best > 0 && (
          <div className="rk-mark rk-best" style={{ bottom: percent(share(best)) }}>
            <span>{text.up.best}</span>
            <b>{km(best)}</b>
          </div>
        )}
        <div className="rk-trail" data-off={aim < 1 ? '' : undefined} />
        <div className="rk-flyer" data-fallen={fallen ? '' : undefined}>
          <svg viewBox="-130 -640 260 660" aria-hidden="true">
            <RocketDrawing
              plan={{
                ...plan,
                stages: plan.stages.map((one) => ({ ...one, tank: Math.min(one.tank, 3) })),
              }}
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
