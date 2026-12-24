import { EARTH, STANDARD_GRAVITY } from '../data/bodies.ts';

/**
 * Two craft that meet in a round orbit. One of them is the middle of everything here, and the other
 * moves around it by the equations of Clohessy and Wiltshire. They say what everybody finds
 * strange at first: whoever goes forward rises, and whoever rises falls behind.
 *
 * Lengths in this file are in m and speeds in m/s, because two craft that meet are close together.
 * `x` points away from the Earth, `y` along the flight, and `z` to the side.
 */
export interface Vector {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
export interface Motion {
  readonly place: Vector;
  readonly speed: Vector;
}

/** The angle that a round orbit covers every second, rad. `altitude` in km. */
export const orbitRate = (altitude: number): number =>
  Math.sqrt(EARTH.mu / (EARTH.radius + altitude) ** 3);

/** Where something is after `t` seconds without any thrust. `n` is the rate of the orbit. */
export function drift({ place, speed }: Motion, n: number, t: number): Motion {
  const s = Math.sin(n * t);
  const c = Math.cos(n * t);
  const { x, y, z } = place;
  return {
    place: {
      x: (4 - 3 * c) * x + (s / n) * speed.x + (2 / n) * (1 - c) * speed.y,
      y:
        y + 6 * (s - n * t) * x - (2 / n) * (1 - c) * speed.x + ((4 * s - 3 * n * t) / n) * speed.y,
      z: z * c + (speed.z / n) * s,
    },
    speed: {
      x: 3 * n * s * x + c * speed.x + 2 * s * speed.y,
      y: -6 * n * (1 - c) * x - 2 * s * speed.x + (4 * c - 3) * speed.y,
      z: -z * n * s + speed.z * c,
    },
  };
}

/** The speed something needs at `from`, to be at `to` after `t` seconds without more thrust. */
export function speedToReach(from: Vector, to: Vector, n: number, t: number): Vector {
  const s = Math.sin(n * t);
  const c = Math.cos(n * t);
  const x = to.x - (4 - 3 * c) * from.x;
  const y = to.y - from.y - 6 * (s - n * t) * from.x;
  const a = s / n;
  const b = (2 / n) * (1 - c);
  const d = (4 * s - 3 * n * t) / n;
  const all = a * d + b * b;
  return {
    x: (d * x - b * y) / all,
    y: (a * y + b * x) / all,
    z: ((to.z - from.z * c) * n) / s,
  };
}

/** This never changes without thrust. It is the energy of the motion around the other craft. */
export const energyOf = ({ place, speed }: Motion, n: number): number =>
  (speed.x ** 2 + speed.y ** 2 + speed.z ** 2 - 3 * (n * place.x) ** 2 + (n * place.z) ** 2) / 2;

export const lengthOf = ({ x, y, z }: Vector): number => Math.hypot(x, y, z);
const minus = (a: Vector, b: Vector): Vector => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const plus = (a: Vector, b: Vector): Vector => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const STILL: Vector = { x: 0, y: 0, z: 0 };

/** One puff of the thrusters, and the way that begins with it. */
export interface Arc {
  /** s */
  readonly at: number;
  /** The change of speed, m/s. */
  readonly push: Vector;
  /** Place and speed just after it. */
  readonly after: Motion;
}

/** The way of one craft to the other: thrust in short puffs, and free fall in between. */
export class Track {
  readonly arcs: Arc[] = [];
  readonly n: number;
  /** The end of what is planned so far, s. */
  end = 0;

  constructor(n: number, place: Vector) {
    this.n = n;
    this.arcs.push({ at: 0, push: STILL, after: { place, speed: STILL } });
  }

  #arcAt(t: number): Arc {
    const { arcs } = this;
    let low = 0;
    let high = arcs.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if ((arcs[middle]?.at ?? Infinity) <= t) low = middle;
      else high = middle - 1;
    }
    // There is always a first one.
    return arcs[low] as Arc;
  }

  at(t: number): Motion {
    const arc = this.#arcAt(t);
    return drift(arc.after, this.n, Math.max(0, t - arc.at));
  }

  /** All puffs after `from` and up to `to`. */
  puffs(from: number, to: number): Arc[] {
    return this.arcs.filter(({ at }) => at > from && at <= to);
  }

  /** Changes the speed at the end of the plan. Returns what it takes, m/s. */
  push(change: Vector): number {
    const now = this.at(this.end);
    this.arcs.push({
      at: this.end,
      push: change,
      after: { place: now.place, speed: plus(now.speed, change) },
    });
    return lengthOf(change);
  }

  /** Free fall for a while. */
  wait(seconds: number): void {
    this.end += seconds;
  }

  /**
   * A straight way in short hops, each with a puff that aims at the next point. `arrives` is the
   * speed that is left at the end: none for a stop, more for a contact. Returns the sum of all
   * puffs, m/s.
   */
  go(to: Vector, speed: number, hop: number, arrives: 'stops' | 'touches' = 'stops'): number {
    const { place: from } = this.at(this.end);
    const way = minus(to, from);
    const seconds = lengthOf(way) / speed;
    if (seconds <= 0) return 0;
    const hops = Math.max(1, Math.round(seconds / hop));
    let sum = 0;
    for (let i = 1; i <= hops; i++) {
      const now = this.at(this.end);
      const next = {
        x: from.x + (way.x * i) / hops,
        y: from.y + (way.y * i) / hops,
        z: from.z + (way.z * i) / hops,
      };
      sum += this.push(minus(speedToReach(now.place, next, this.n, seconds / hops), now.speed));
      this.wait(seconds / hops);
    }
    if (arrives === 'stops') sum += this.stop();
    return sum;
  }

  /** Stands still beside the other craft. In front of it and behind it that costs nothing more. */
  stop(): number {
    const { speed } = this.at(this.end);
    return this.push({ x: -speed.x, y: -speed.y, z: -speed.z });
  }
}

/** Propellant for a change of speed, kg. `mass` in kg before it, `isp` in s. */
export const fuelFor = (mass: number, change: number, isp: number): number =>
  mass * (1 - Math.exp(-change / (isp * STANDARD_GRAVITY)));

/** What a tank can do, m/s. */
export const speedFrom = (mass: number, fuel: number, isp: number): number =>
  isp * STANDARD_GRAVITY * Math.log(mass / (mass - fuel));

/** An angle in degrees, brought between -180 and 180. */
export const wrap = (angle: number): number => angle - 360 * Math.round(angle / 360);

/**
 * How high the Sun stands over the way ahead, in degrees: 0 is straight ahead, 90 above, 180 behind.
 * It moves once around in every orbit.
 */
export const sunAhead = (start: number, n: number, t: number): number =>
  wrap(start + (n * t * 180) / Math.PI);

/** The horizon lies lower than level, seen from an orbit. Degrees. */
export const dipAt = (altitude: number): number =>
  (Math.acos(EARTH.radius / (EARTH.radius + altitude)) * 180) / Math.PI;

/** The Earth stands in front of the Sun. */
export const isNight = (sun: number, altitude: number): boolean =>
  Math.asin(Math.sin((sun * Math.PI) / 180)) * (180 / Math.PI) < -dipAt(altitude);

/** The Sun shines straight into the camera that looks ahead. */
export const isGlare = (sun: number, altitude: number): boolean =>
  Math.abs(sun) < 24 && !isNight(sun, altitude);

/** What the latches of a craft can still hold. */
export interface Latch {
  /** m beside the middle */
  readonly offset: number;
  /** degrees */
  readonly angle: number;
  /** m/s */
  readonly speed: number;
}

/** A contact in shares of what the latches can take: they hold at 1 or less. */
export const strain = (latch: Latch, { offset, angle, speed }: Latch): number =>
  Math.hypot(offset / latch.offset, angle / latch.angle, speed / latch.speed);

/**
 * The chance that the latches hold, if the angle and the speed are known and the craft arrives
 * somewhere around the middle with this spread, m. The same in both directions across.
 */
export function chanceToHold(latch: Latch, angle: number, speed: number, spread: number): number {
  const room = 1 - (angle / latch.angle) ** 2 - (speed / latch.speed) ** 2;
  return room <= 0 ? 0 : 1 - Math.exp(-(room * latch.offset ** 2) / (2 * spread ** 2));
}

/** How far beside the middle it arrives for a dice between 0 and 1, m. Fits to `chanceToHold`. */
export const offsetFrom = (dice: number, spread: number): number =>
  spread * Math.sqrt(-2 * Math.log(1 - Math.min(dice, 0.999)));

/** The other end of an orbit, km, after a change of speed at a height, m/s. Minus slows down. */
export function otherEnd(altitude: number, change: number): number {
  const r = EARTH.radius + altitude;
  const v = Math.sqrt(EARTH.mu / r) + change / 1000;
  return (1 / (2 / r - v ** 2 / EARTH.mu)) * 2 - r - EARTH.radius;
}

/** How high a push lifts a round orbit that ends round again, km. */
export function liftedBy(altitude: number, change: number): number {
  let low = altitude;
  let high = altitude + 3000;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (liftCost(altitude, middle) < change) low = middle;
    else high = middle;
  }
  return low;
}

/** The speed of a round orbit, km/s. */
const round = (r: number) => Math.sqrt(EARTH.mu / r);

/** The two burns from one round orbit to another, m/s together. Heights in km. */
export function liftCost(from: number, to: number): number {
  const [a, b] = [EARTH.radius + from, EARTH.radius + to];
  const at = (r: number) => Math.sqrt(EARTH.mu * (2 / r - 2 / (a + b)));
  return (Math.abs(at(a) - round(a)) + Math.abs(round(b) - at(b))) * 1000;
}
