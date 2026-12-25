import { useEffect, useRef } from 'react';
import { EARTH } from '../../data/bodies.ts';
import { AHEAD, wayAhead } from '../../render/land/own/orbitPlan.ts';
import { ownNow } from '../../state/landStore.ts';
import { SMALL_EARTH, SmallEarth } from '../land/SmallEarth.tsx';
import { ownFlightText as text } from '../../text/own-flight.ts';

/** Half the picture, and the largest circle in it. */
const HALF = 70;
const ROOM = 60;
const points = new Float32Array((AHEAD + 1) * 2);

/** A place at this angle from the pad, which is on top. The flight goes to the right. */
const spot = (angle: number, r: number) =>
  `${(HALF + r * Math.sin(angle)).toFixed(1)} ${(HALF - r * Math.cos(angle)).toFixed(1)}`;

/**
 * The Earth from the side, to scale, and the way that lies ahead if the engine stopped now. It comes
 * down again further and further away, until it goes all the way round and closes.
 */
export function OwnWay() {
  const box = useRef<SVGSVGElement>(null);
  const earth = useRef<SVGGElement>(null);
  const ahead = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  useEffect(() => {
    let large = 0;
    const write = () => {
      const { state, altitude, t, lossAt } = ownNow;
      const shown = altitude > 60 && t < lossAt;
      if (box.current) box.current.dataset['shown'] = String(shown);
      if (!shown) return;
      const count = wayAhead(state, points);
      let top: number = EARTH.radius * 1.05;
      for (let i = 0; i < count; i++) top = Math.max(top, points[i * 2 + 1] ?? 0);
      // A way that leads far out makes the Earth smaller, but not in one jump.
      large = large === 0 ? top : large + (top - large) * 0.2;
      const scale = ROOM / large;
      const size = (EARTH.radius * scale) / SMALL_EARTH;
      earth.current?.setAttribute(
        'transform',
        `translate(${String(HALF)} ${String(HALF)}) scale(${size.toFixed(4)})`,
      );
      let path = '';
      // Close to the ground the line keeps a little distance, or nobody would see it.
      const lift = (r: number) => Math.min(ROOM + 3, r * scale + 2.5);
      for (let i = 0; i < count; i++)
        path += `${i === 0 ? 'M' : 'L'}${spot(points[i * 2] ?? 0, lift(points[i * 2 + 1] ?? 0))}`;
      ahead.current?.setAttribute('d', path);
      const angle = Math.atan2(state.y, state.x);
      const r = lift(Math.hypot(state.x, state.y));
      dot.current?.setAttribute('cx', String(HALF + r * Math.sin(angle)));
      dot.current?.setAttribute('cy', String(HALF - r * Math.cos(angle)));
      if (box.current) box.current.dataset['closed'] = String(count > AHEAD);
    };
    write();
    const timer = setInterval(write, 80);
    return () => clearInterval(timer);
  }, []);
  return (
    <svg
      ref={box}
      className="own-way"
      viewBox={`0 0 ${String(HALF * 2)} ${String(HALF * 2)}`}
      role="img"
      aria-label={text.way}
    >
      <circle cx={HALF} cy={HALF} r={HALF - 1} />
      <g ref={earth}>
        <SmallEarth />
      </g>
      <path ref={ahead} />
      <circle ref={dot} r="4" />
    </svg>
  );
}
