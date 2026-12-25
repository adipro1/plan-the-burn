import { EARTH, STANDARD_GRAVITY } from '../data/bodies.ts';
import { airAt } from './reentry.ts';

/**
 * A capsule that leaves its rocket on the way up: pulled away by a rocket of its own, or by itself
 * high above the air. It flies in one plane over level ground, turns its shield down, and its
 * parachute brings it to the water. Metres, seconds and kilograms. The same start always gives the
 * same way.
 */
export interface Leaver {
  /** kg, and m across the shield. */
  readonly mass: number;
  readonly width: number;
  /** m² of cloth. */
  readonly cloth: number;
}
export interface LeaveFrom {
  /** m over the sea, m/s, and rad above level. */
  readonly height: number;
  readonly speed: number;
  readonly climb: number;
}
export interface Pull {
  /** g that the escape rocket gives, for how long, and how long after the alarm it lights, s. */
  readonly push: number;
  readonly lasts: number;
  readonly after: number;
}
/** What a healthy escape rocket does. */
export const PULL: Pull = { push: 10.5, lasts: 2.6, after: 0 };

export type EscapePhase = 'wait' | 'pull' | 'rise' | 'fall' | 'chute' | 'down';
export interface EscapeSample {
  readonly t: number;
  /** m along the ground, and over the sea. */
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** g that whoever sits inside feels. */
  readonly push: number;
  /** Share of the cloth that is open. */
  readonly cloth: number;
  readonly phase: EscapePhase;
}
export interface EscapeFlight {
  readonly samples: readonly EscapeSample[];
  /** Seconds after the alarm. The tower is thrown off at `free`. */
  readonly free: number;
  readonly top: number;
  readonly opens: number;
  readonly time: number;
  /** m */
  readonly highest: number;
  /** g */
  readonly strongestPush: number;
  /** m/s at the water. */
  readonly touchdown: number;
}

/** Drag of a capsule that falls shield first, and of its parachute. */
const BLUNT = 1.3;
const CLOTH = 1.5;
/** m over the sea at which the parachute opens, if it is slow enough, and how long it fills, s. */
const OPENS = 1300;
const SLOW = 160;
const FILLS = 3.2;
/** Up, and a little to the side of the sea, rad above level. */
const AIMS = 1.2;

export function leave(craft: Leaver, from: LeaveFrom, pull: Pull | null): EscapeFlight {
  const area = (Math.PI / 4) * craft.width ** 2;
  let [x, y] = [0, from.height];
  let vx = from.speed * Math.cos(from.climb);
  let vy = from.speed * Math.sin(from.climb);
  let t = 0;
  let highest = y;
  let strongestPush = 0;
  let top = Infinity;
  let opens = Infinity;
  const burnt = pull ? pull.after + pull.lasts : 0;
  // The tower stays until the capsule is slow, so that it can be turned around with it.
  const free = pull ? burnt + 3.5 : 0;
  // Close to the ground it goes straight up and away. In flight it follows the way it had.
  const aim = from.speed < 60 ? AIMS : Math.min(1.4, Math.max(from.climb, 0.4));
  const samples: EscapeSample[] = [];
  let last = -Infinity;
  while (t < 1500) {
    const speed = Math.hypot(vx, vy);
    const pulls = pull !== null && t >= pull.after && t < burnt;
    const cloth = opens < Infinity ? Math.min(1, 0.05 + ((t - opens) / FILLS) ** 2) : 0;
    const drag =
      (0.5 *
        airAt(y / 1000) *
        speed *
        (BLUNT * area * (pulls ? 0.5 : 1) + CLOTH * cloth * craft.cloth)) /
      craft.mass;
    const thrust = pulls ? pull.push * STANDARD_GRAVITY : 0;
    const ax = -drag * vx + thrust * Math.cos(aim);
    const ay = -drag * vy + thrust * Math.sin(aim);
    const push = Math.hypot(ax, ay) / STANDARD_GRAVITY;
    strongestPush = Math.max(strongestPush, push);
    const phase: EscapePhase =
      opens < Infinity
        ? 'chute'
        : pulls
          ? 'pull'
          : pull !== null && t < pull.after
            ? 'wait'
            : vy > 0
              ? 'rise'
              : 'fall';
    const near = y < 20000;
    if (t - last >= (near ? 0.1 : 1)) {
      last = t;
      samples.push({ t, x, y, vx, vy, push, cloth, phase });
    }
    const dt = near ? 0.02 : 0.2;
    // Whoever flies fast enough is held up a little by the bend of the Earth.
    const r = EARTH.radius * 1000 + y;
    const down = (EARTH.mu * 1e9) / (r * r) - (vx * vx) / r;
    vx += ax * dt;
    vy += (ay - down) * dt;
    x += vx * dt;
    y += vy * dt;
    t += dt;
    highest = Math.max(highest, y);
    if (vy <= 0 && top === Infinity && t > burnt) top = t;
    if (opens === Infinity && top < Infinity && t > free && y < OPENS && speed < SLOW) opens = t;
    if (y <= 0 && vy < 0) break;
  }
  const touchdown = -vy;
  samples.push({ t, x, y: 0, vx, vy, push: 1, cloth: 1, phase: 'down' });
  return { samples, free, top, opens, time: t, highest, strongestPush, touchdown };
}

/** The state at any moment, between two samples. */
export function escapeAt({ samples }: EscapeFlight, t: number): EscapeSample {
  const first = samples[0];
  const last = samples.at(-1);
  if (!first || !last) throw new Error('This flight has no samples.');
  if (t <= first.t) return first;
  if (t >= last.t) return last;
  let [low, high] = [0, samples.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((samples[middle]?.t ?? 0) <= t) low = middle;
    else high = middle;
  }
  const [a, b] = [samples[low] ?? first, samples[high] ?? last];
  const s = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const mix = (one: number, two: number) => one + (two - one) * s;
  return {
    t,
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    vx: mix(a.vx, b.vx),
    vy: mix(a.vy, b.vy),
    push: mix(a.push, b.push),
    cloth: mix(a.cloth, b.cloth),
    phase: a.phase,
  };
}
