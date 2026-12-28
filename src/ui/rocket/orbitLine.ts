import { EARTH } from '../../data/bodies.ts';
import type { RocketGoalInfo } from '../../data/company/rockets.ts';
import type { RocketFlight } from '../../sim/rocketAscent.ts';

/**
 * The calculated way of a rocket as lines for a small picture, 200 units wide, with the pad at the
 * top of the Earth. Angles are true. Low heights are drawn larger than they are, because an orbit
 * at 200 km would lie on the edge of the Earth like paint.
 */
export interface OrbitLine {
  /** Radius of the Earth, and where its middle is. */
  readonly earth: { readonly r: number; readonly x: number; readonly y: number };
  /** From the pad to the end of the powered flight, or down to the sea. */
  readonly climb: string;
  /** One time round, from there on. Null for a rocket that comes down again. */
  readonly round: string | null;
  /** The orbit that is wanted. */
  readonly wanted: string;
  /** Where a stage has let go. */
  readonly steps: readonly Point[];
  /** Where it is at the end. */
  readonly end: Point;
}
type Point = readonly [x: number, y: number];

/** In the picture: the edge that stays free, the Earth and the height of the wanted orbit. */
const HALF = 93;
const EARTH_SIZE = 66;
const ORBIT_HEIGHT = 21;
/** Higher than this nothing leaves the picture. */
const HIGHEST = 28;
/** Units between two points. */
const FINE = 1.6;

const n = (value: number) => String(Number(value.toFixed(1)));
const line = (points: readonly Point[]) =>
  points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join('');

export function orbitLine(flight: RocketFlight, goal: RocketGoalInfo): OrbitLine {
  const far = goal.apogee > goal.perigee + 5000;
  const last = flight.samples.at(-1);
  // A long path is drawn as it is. Its highest point lies opposite to where the last push was.
  const size = (goal.apogee + goal.perigee) / 2 + EARTH.radius;
  const scale = HALF / size;
  const axis = far && last && flight.orbit ? axisOf(last) : Math.PI;
  const shift = (((goal.apogee - goal.perigee) / 2) * scale) as number;
  const middle: Point = far ? [-Math.sin(axis) * shift, Math.cos(axis) * shift] : [0, 0];
  const place = (angle: number, height: number): Point => {
    const r = far
      ? (EARTH.radius + height) * scale
      : EARTH_SIZE +
        HIGHEST * Math.tanh((Math.max(0, height) * ORBIT_HEIGHT) / goal.apogee / HIGHEST);
    return [middle[0] + Math.sin(angle) * r, middle[1] - Math.cos(angle) * r];
  };
  const at = ({ x, y }: { readonly x: number; readonly y: number }) =>
    place(Math.atan2(y, x), Math.hypot(x, y) - EARTH.radius);

  const climb: Point[] = [];
  for (const sample of flight.samples) {
    const next = at(sample);
    const before = climb.at(-1);
    if (!before || Math.hypot(next[0] - before[0], next[1] - before[1]) > FINE) climb.push(next);
  }
  const end = last ? at(last) : place(0, 0);
  climb.push(end);
  const steps = flight.events
    .filter(({ kind }) => kind === 'separation' || kind === 'boosters-away')
    .flatMap(({ t }) => {
      const one = flight.samples.find((sample) => sample.t >= t);
      return one ? [at(one)] : [];
    });

  /** An orbit once round, from an angle on. */
  const circle = (from: number, low: number, high: number, top: number) => {
    const [a, b] = [low + EARTH.radius, high + EARTH.radius];
    const e = (b - a) / (b + a);
    const p = a * (1 + e);
    const points: Point[] = [];
    for (let i = 0; i <= 120; i++) {
      const angle = from + (i / 120) * Math.PI * 2;
      points.push(place(angle, p / (1 - e * Math.cos(angle - top)) - EARTH.radius));
    }
    return line(points);
  };
  const { orbit } = flight;
  return {
    earth: { r: far ? EARTH.radius * scale : EARTH_SIZE, x: middle[0], y: middle[1] },
    climb: line(climb),
    round:
      last && orbit
        ? circle(Math.atan2(last.y, last.x), orbit.perigee, orbit.apogee, axisOf(last))
        : null,
    wanted: circle(0, goal.perigee, goal.apogee, axis),
    steps,
    end,
  };
}

/** The direction of the highest point of an orbit, from one place and speed on it. */
function axisOf({
  x,
  y,
  vx,
  vy,
}: {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}): number {
  const r = Math.hypot(x, y);
  const turn = x * vy - y * vx;
  // This arrow points to the lowest point.
  const ex = (vy * turn) / EARTH.mu - x / r;
  const ey = (-vx * turn) / EARTH.mu - y / r;
  return Math.atan2(-ey, -ex);
}
