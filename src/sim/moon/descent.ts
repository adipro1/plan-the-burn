import { MOON, STANDARD_GRAVITY } from '../../data/bodies.ts';

/**
 * From a low orbit down to the ground of the Moon, and back up. One engine works against speed and
 * weight, and its computer decides from moment to moment how strongly it burns and how far it leans.
 * There is no air, so nothing else slows the craft down.
 *
 * Here everything is in m, kg and s, because the last part is about centimetres.
 */
export interface Lander {
  /** Everything but propellant. */
  readonly dry: number;
  readonly propellant: number;
  /** N at full power, and the smallest share that the engine can do. */
  readonly thrust: number;
  readonly least: number;
  /** s */
  readonly isp: number;
}

/** One moment. `x` runs along the flight, `h` is the height over the ground. */
export interface Moment {
  readonly t: number;
  readonly x: number;
  readonly h: number;
  readonly vx: number;
  readonly vh: number;
  /** Share of the full thrust. */
  readonly power: number;
  /** How far the engine leans from upright, rad. A quarter turn is flat against the flight. */
  readonly lean: number;
  readonly propellant: number;
}

const RADIUS = MOON.radius * 1000;
const MU = MOON.mu * 1e9;
/** Gravity on the ground, m/s². */
export const MOON_GRAVITY = MU / RADIUS ** 2;
/** The engine starts here, m. The orbit before it goes up to `HIGH`. */
export const STARTS = 15000;
const HIGH = 100000;
/** Speed over the ground at the lowest point of that orbit, m/s. */
export const ORBIT_SPEED = Math.sqrt(
  MU * (2 / (RADIUS + STARTS) - 2 / (2 * RADIUS + STARTS + HIGH)),
);

const STEP = 0.2;
/** The engine stops when a probe under the feet touches the ground, m. */
export const PROBE = 1;
/** Nobody leans further than this in the last part, rad. */
const TILT = 0.6;

export interface Goal {
  /** What the craft should have at the end: height over the ground, and both speeds. */
  readonly h: number;
  readonly vh: number;
  readonly vx: number;
}

/** A flight that is made piece by piece. The ground is at 0. */
export class Descent {
  readonly lander: Lander;
  readonly path: Moment[] = [];
  t = 0;
  x = 0;
  h: number;
  vx: number;
  vh: number;
  propellant: number;
  /** The computer takes the ground to be so much lower than it is, m. */
  wrong = 0;
  /** Share of its thrust that the engine really gives. */
  strength: number;
  /** Speed to the side that the computer does not know of, m/s. */
  drift = 0;
  power = 0;
  lean = Math.PI / 2;
  /** It has met the ground. */
  down = false;
  /** The propellant ran out before that. */
  dry = false;

  constructor(lander: Lander, from: Partial<Goal> & { strength?: number } = {}) {
    this.lander = lander;
    this.h = from.h ?? STARTS;
    this.vx = from.vx ?? ORBIT_SPEED;
    this.vh = from.vh ?? 0;
    this.strength = from.strength ?? 1;
    this.propellant = lander.propellant;
    this.#note();
  }

  get mass(): number {
    return this.lander.dry + this.propellant;
  }
  /** What pulls it down: gravity, less what its own speed around the Moon carries. */
  get pull(): number {
    const r = RADIUS + this.h;
    return MU / r ** 2 - this.vx ** 2 / r;
  }
  /** Change of speed that the rest of the propellant can still do, m/s. */
  get left(): number {
    const { dry, isp } = this.lander;
    return isp * STANDARD_GRAVITY * Math.log(this.mass / dry);
  }
  /** Seconds that it could still hover here. */
  get hover(): number {
    const { isp, dry } = this.lander;
    return ((isp * STANDARD_GRAVITY) / MOON_GRAVITY) * Math.log(this.mass / dry);
  }

  #note(): void {
    const { t, x, h, vx, vh, power, lean, propellant } = this;
    this.path.push({ t, x, h, vx, vh, power, lean, propellant });
  }

  /** One step with an acceleration that the engine should give: along the flight, and up. */
  #step(ax: number, ah: number, most: number): void {
    if (this.down) return;
    const { thrust, least, isp } = this.lander;
    const wanted = (Math.hypot(ax, ah) * this.mass) / thrust;
    let power = wanted > 0.001 ? Math.min(most, this.strength, Math.max(least, wanted)) : 0;
    if (this.propellant <= 0) {
      if (power > 0) this.dry = true;
      power = 0;
    }
    if (wanted > 0.001) this.lean = Math.atan2(-ax, ah);
    this.power = power;
    const push = (power * thrust) / this.mass;
    const [px, ph] = [-Math.sin(this.lean) * push, Math.cos(this.lean) * push];
    const [r, g] = [RADIUS + this.h, this.pull];
    const nextX = this.vx + (px - (this.vx * this.vh) / r) * STEP;
    const nextH = this.vh + (ph - g) * STEP;
    const before = this.h;
    // Over the ground it is a little slower than up here.
    this.x += ((this.vx + nextX) / 2) * (RADIUS / r) * STEP;
    this.h += ((this.vh + nextH) / 2) * STEP;
    this.vx = nextX;
    this.vh = nextH;
    this.t += STEP;
    this.propellant = Math.max(
      0,
      this.propellant - ((power * thrust) / (isp * STANDARD_GRAVITY)) * STEP,
    );
    if (this.h <= 0) {
      // Back to the moment of contact.
      const share = before / Math.max(1e-9, before - this.h);
      this.t -= STEP * (1 - share);
      this.h = 0;
      this.down = true;
      this.power = 0;
    }
    this.#note();
  }

  /**
   * Flies to a goal with the engine at no more than `most`. The time that is left follows from the
   * speed that has to go. It works in both directions, down to the ground and up into an orbit.
   * `until` ends it early, for something that happens on the way.
   */
  steer(goal: Goal, most: number, until?: (flight: this) => boolean): this {
    const { thrust, isp } = this.lander;
    const flow = isp * STANDARD_GRAVITY;
    const brakes = this.vx > goal.vx;
    let upright = 0.3;
    let ah = 0;
    for (let i = 0; i < 9000 && !this.down; i++) {
      const more = goal.vx - this.vx;
      if (brakes ? more >= 0 : more <= 0) break;
      const full = (Math.min(most, this.strength) * thrust) / this.mass;
      const along = Math.sqrt(Math.max(0.05, 1 - upright * upright));
      // The craft gets lighter while it burns, so the end comes sooner than at first sight.
      const left = Math.max(STEP, (flow / full) * (1 - Math.exp(-Math.abs(more) / (flow * along))));
      const high = this.h + this.wrong;
      // In the last seconds a small error would ask for a large turn, so it keeps what it has.
      if (left > 38) ah = (6 * (goal.h - high)) / left ** 2 - (4 * this.vh + 2 * goal.vh) / left;
      const lifts = Math.min(full * 0.8, Math.max(-full * 0.4, ah + this.pull));
      upright = lifts / full;
      const ax = Math.sign(more) * Math.sqrt(full ** 2 - lifts ** 2);
      this.#step(ax, lifts, most);
      if (this.dry || until?.(this)) break;
    }
    return this;
  }

  /** Flies to a place and a speed in a fixed time, with an engine that can be turned down. */
  approach(goal: Goal & { readonly x?: number }, seconds: number): this {
    const end = this.t + seconds;
    const h = Math.max(goal.h, 0) - this.wrong;
    while (this.t < end - STEP / 2 && !this.down) {
      const left = Math.max(1.4, end - this.t);
      const short = end - this.t < 1.4;
      let ax = (goal.vx - this.vx) / left;
      if (goal.x !== undefined && !short)
        ax = (6 * (goal.x - this.x)) / left ** 2 - (4 * this.vx + 2 * goal.vx) / left;
      let ah = (goal.vh - this.vh) / left;
      if (!short) ah = (6 * (h - this.h)) / left ** 2 - (4 * this.vh + 2 * goal.vh) / left;
      const up = Math.max(0.2, ah + this.pull);
      this.#step(Math.max(-up * TILT, Math.min(up * TILT, ax)), up, 1);
    }
    return this;
  }

  /** Seconds that such an approach to a hover needs at least, if it may not fall like a stone. */
  timeTo(h: number, least: number): number {
    const deep = this.h + this.wrong - h;
    let seconds = least;
    while (seconds < 400 && (6 * deep) / seconds ** 2 + (4 * this.vh) / seconds > 0.85)
      seconds += 2;
    while (seconds < 400 && (6 * deep) / seconds ** 2 + (2 * this.vh) / seconds > 1.6) seconds += 2;
    return seconds;
  }

  /** The engine is off, and it falls. */
  fall(seconds: number): this {
    for (let i = 0; i < seconds / STEP && !this.down; i++) this.#step(0, 0, 0);
    return this;
  }

  /** Straight up and down, for so long: the speed along stays as it is. */
  upright(seconds: number, vh = this.vh): this {
    for (let i = 0; i < seconds / STEP && !this.down; i++)
      this.#step(0, Math.max(0, this.pull + (vh - this.vh) / 2), 1);
    return this;
  }

  /**
   * Down to a height, slower and slower, and on until the probe touches. Then the engine stops, and
   * the last metre is a fall. What the computer does not know of moves the craft to the side.
   */
  sink(to = 0): this {
    while (!this.down && this.h > Math.max(to, PROBE)) {
      const wanted = -Math.min(6, Math.max(0.9, this.h / 9));
      const ah = Math.max(-1.2, Math.min(2, (wanted - this.vh) / 1.2));
      const ax = Math.max(-0.4, Math.min(0.4, (this.drift - this.vx) / 2));
      this.#step(ax, this.pull + ah, 1);
    }
    if (to > 0) return this;
    this.lean = 0;
    while (!this.down) this.#step(0, 0, 0);
    return this;
  }
}

/** The moment of a flight at a time, between two noted ones. */
export function momentAt(path: readonly Moment[], t: number): Moment {
  let [low, high] = [0, path.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((path[middle]?.t ?? 0) <= t) low = middle;
    else high = middle;
  }
  const [a, b] = [path[low], path[high]];
  if (!a || !b) throw new Error('A flight without a moment.');
  const s = Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-6, b.t - a.t)));
  const mix = (key: keyof Moment) => a[key] + (b[key] - a[key]) * s;
  return {
    t: mix('t'),
    x: mix('x'),
    h: mix('h'),
    vx: mix('vx'),
    vh: mix('vh'),
    power: s < 0.5 ? a.power : b.power,
    lean: mix('lean'),
    propellant: mix('propellant'),
  };
}

/** Where a craft that comes up from the ground stops its engine: 17 km up, on the way to 85 km. */
export const REACHES: Goal = {
  h: 17000,
  vh: 5,
  vx: Math.sqrt(MU * (2 / (RADIUS + 17000) - 2 / (2 * RADIUS + 17000 + 85000))),
};

/** From where it is into an orbit. It works if there is propellant left at the end. */
export function climb(flight: Descent): Descent {
  if (flight.h < 400) {
    // First straight up, away from every hill.
    flight.approach({ h: flight.h + 250, vh: 32, vx: flight.vx }, 14);
  }
  return flight.steer(REACHES, 1);
}

export const inOrbit = ({ down, dry, vx, h }: Descent): boolean =>
  !down && !dry && h > 12000 && vx > REACHES.vx - 2;

/** How the legs stand after the contact. */
export interface Feet {
  /** From the middle to a foot, and from the ground to the middle of the weight, m. */
  readonly reach: number;
  readonly middle: number;
}
export interface Stand {
  /** How it leans in the end, rad. */
  readonly tilt: number;
  /** It fell over. */
  readonly over: boolean;
}

/**
 * Whether it stays on its four feet. A foot on a stone lifts one side. The speed to the side, and a
 * part of the fall when one foot touches first, try to lift the middle of the weight over the edge
 * between two feet. It falls over when that energy is enough.
 */
export function standAfter(
  { reach, middle }: Feet,
  { slope, stone, side, fall }: { slope: number; stone: number; side: number; fall: number },
): Stand {
  const edge = reach * Math.SQRT1_2;
  const tilt = slope + Math.atan(stone / (2 * edge));
  const tips = Math.atan2(edge, middle);
  if (tilt >= tips) return { tilt, over: true };
  const arm = Math.hypot(edge, middle);
  const push = side + (stone > 0.05 || slope > 0.1 ? 0.18 * fall : 0);
  const needs = MOON_GRAVITY * arm * (1 - Math.cos(tips - tilt));
  return { tilt, over: push ** 2 / 2 > needs };
}
