import { STANDARD_GRAVITY } from '../../data/bodies.ts';

/**
 * From space down to the ground of Mars: a shield against the heat, a parachute, and at the end
 * engines that lower the rover on ropes. The air is real but thin, a hundredth of ours: enough to
 * burn in, and too little for a parachute alone.
 *
 * All motion is in one plane. Everything in m, kg, s and N, because the last part is about
 * centimetres. It knows nothing about players.
 */
const MU = 4.282837e13;
export const MARS_RADIUS = 3389500;
/** Gravity on the ground, m/s². */
export const MARS_GRAVITY = MU / MARS_RADIUS ** 2;
/** The air at the ground, kg/m³, and the height in which it gets thinner by a factor of 2.7, m. */
const AIR = 0.02;
const FADES = 11100;
export const marsAir = (h: number): number => AIR * Math.exp(-Math.max(0, h) / FADES);
/** Speed of sound in it, m/s. */
export const MARS_SOUND = 235;
/** Sutton and Graves, for air that is nearly all carbon dioxide. */
const HEATING = 1.9027e-4;

/** Here the air begins to count, m. How fast such a craft arrives, m/s, and how steeply, degrees. */
export const EDGE = 125000;
export const ARRIVES = 5400;
export const DIVES = 15.2;

export interface MarsCraft {
  /** kg: the shield in front, the shell with the parachute behind, the flying crane, the rover. */
  readonly shield: number;
  readonly shell: number;
  readonly crane: number;
  readonly rover: number;
  readonly propellant: number;
  /** m² that meet the air, how badly they slip through it, and lift as a share of that. */
  readonly area: number;
  readonly drag: number;
  readonly lift: number;
  /** How round the shield is, m. */
  readonly round: number;
  /** m² of cloth times its drag. */
  readonly cloth: number;
  /** All engines together, N, and how well they use their propellant, s. */
  readonly thrust: number;
  readonly isp: number;
  /** m of rope between the crane and the wheels. */
  readonly rope: number;
}

export interface MarsMoment {
  readonly t: number;
  readonly x: number;
  /** Over the ground of the landing place. On the ropes it is the height of the crane. */
  readonly h: number;
  readonly vx: number;
  readonly vh: number;
  /** Share of the full thrust, and how far the engines lean from upright, rad. */
  readonly power: number;
  readonly lean: number;
  readonly propellant: number;
  /** W/m² at the middle of the shield, and the push that the craft feels, g. */
  readonly heat: number;
  readonly push: number;
  /** Share of the cloth that catches air. */
  readonly cloth: number;
  /** m of rope that are out. */
  readonly rope: number;
}

const STEP = 0.1;
/** Above this the step may be longer. */
const LONG = 0.25;
/** Seconds in which the parachute fills. */
const FILLS = 1.6;
/** Nobody leans further than this near the ground, rad. */
const LEANS = 0.45;

/** A flight that is made piece by piece. The ground is at 0. */
export class Entry {
  readonly craft: MarsCraft;
  readonly path: MarsMoment[] = [];
  t = 0;
  x = 0;
  h = EDGE;
  vx = ARRIVES * Math.cos((DIVES * Math.PI) / 180);
  vh = -ARRIVES * Math.sin((DIVES * Math.PI) / 180);
  propellant: number;
  power = 0;
  lean = 0;
  rope = 0;
  /** How thick the air is today, against what was expected. */
  air = 1;
  /** m/s along the flight, below the height where the parachute opens. */
  wind = 0;
  /** Share of the cloth that can open: 1 if nothing is torn or twisted. */
  whole = 1;
  /** The computer takes the ground to be so much lower than it is, m. */
  wrong = 0;
  shielded = true;
  /** The shell with the parachute is still on. */
  shelled = true;
  opened = Infinity;
  /** The hardest pull on the cloth, Pa. */
  pull = 0;
  down = false;
  dry = false;
  #cloth = 0;
  #heat = 0;
  #push = 0;

  constructor(craft: MarsCraft) {
    this.craft = craft;
    this.propellant = craft.propellant;
    this.#note();
  }

  get mass(): number {
    const { shield, shell, crane, rover } = this.craft;
    return (
      crane + rover + this.propellant + (this.shielded ? shield : 0) + (this.shelled ? shell : 0)
    );
  }
  get speed(): number {
    return Math.hypot(this.vx, this.vh);
  }
  /** Seconds that it could still hover here. */
  get hover(): number {
    const { isp, crane, rover } = this.craft;
    const dry = crane + rover;
    return ((isp * STANDARD_GRAVITY) / MARS_GRAVITY) * Math.log((dry + this.propellant) / dry);
  }
  /** Pressure of the air that comes towards it, Pa. */
  get pressure(): number {
    return 0.5 * this.air * marsAir(this.h) * this.speed ** 2;
  }

  #note(): void {
    const { t, x, h, vx, vh, power, lean, propellant, rope } = this;
    this.path.push({
      t,
      x,
      h,
      vx,
      vh,
      power,
      lean,
      propellant,
      rope,
      heat: this.#heat,
      push: this.#push,
      cloth: this.#cloth,
    });
  }

  /** One step. `ax` and `ah` are what the engines should give, against nothing but gravity. */
  #step(ax: number, ah: number, dt = STEP): void {
    if (this.down) return;
    const { craft, mass } = this;
    const r = MARS_RADIUS + this.h;
    // The air: it pushes against the way that the craft moves through it, and lifts it a little.
    const since = this.t - this.opened;
    this.#cloth = this.shelled && since > 0 ? Math.min(1, since / FILLS) ** 2 * this.whole : 0;
    const [wx, wh] = [this.vx - (since > 0 || !this.shelled ? this.wind : 0), this.vh];
    const flow = Math.hypot(wx, wh);
    const thick = this.air * marsAir(this.h);
    const catches = (this.shelled ? craft.drag * craft.area : 4) + craft.cloth * this.#cloth;
    const drags = (0.5 * thick * flow * catches) / mass;
    const lifts =
      this.shielded && this.#cloth === 0 && flow > 450
        ? drags * craft.lift * Math.max(-1, Math.min(1, (-wh / flow) * 30))
        : 0;
    let [fx, fh] = [-drags * wx - lifts * wh, -drags * wh + lifts * wx];
    this.#heat = this.shielded ? HEATING * Math.sqrt(thick / craft.round) * flow ** 3 : 0;
    // The engines.
    const wanted = Math.hypot(ax, ah);
    let power = wanted > 0.001 ? Math.min(1, (wanted * mass) / craft.thrust) : 0;
    if (this.propellant <= 0) {
      if (power > 0) this.dry = true;
      power = 0;
    }
    if (wanted > 0.001) this.lean = Math.atan2(-ax, ah);
    this.power = power;
    const push = (power * craft.thrust) / mass;
    fx -= Math.sin(this.lean) * push;
    fh += Math.cos(this.lean) * push;
    this.#push = Math.hypot(fx, fh) / STANDARD_GRAVITY;
    const pull = MU / r ** 2 - this.vx ** 2 / r;
    const nextX = this.vx + (fx - (this.vx * this.vh) / r) * dt;
    const nextH = this.vh + (fh - pull) * dt;
    const before = this.h - this.rope;
    this.x += ((this.vx + nextX) / 2) * (MARS_RADIUS / r) * dt;
    this.h += ((this.vh + nextH) / 2) * dt;
    this.vx = nextX;
    this.vh = nextH;
    this.t += dt;
    this.propellant = Math.max(
      0,
      this.propellant - ((power * craft.thrust) / (craft.isp * STANDARD_GRAVITY)) * dt,
    );
    const now = this.h - this.rope;
    if (now <= 0) {
      // Back to the moment of contact.
      const share = before / Math.max(1e-9, before - now);
      this.t -= dt * (1 - share);
      this.h = this.rope;
      this.down = true;
      this.power = 0;
    }
    this.#note();
  }

  /** Behind its shield, until something is reached. */
  enter(until: (flight: this) => boolean): this {
    while (!this.down && this.t < 900) {
      if (until(this)) break;
      this.#step(0, 0, LONG);
    }
    return this;
  }
  /** The parachute shoots out. Too much pull tears it. */
  open(strong: number): this {
    this.opened = this.t;
    this.pull = this.pressure;
    if (this.pull > strong) this.whole *= 0.42;
    return this;
  }
  /** On the parachute, for some seconds or until something is reached. */
  hang(seconds: number, until?: (flight: this) => boolean): this {
    const end = this.t + seconds;
    while (!this.down && this.t < end - STEP / 2) {
      if (until?.(this)) break;
      this.#step(0, 0);
    }
    return this;
  }
  /**
   * Whether the engines have to start now. The parachute brakes better than they do as long as the
   * craft is fast, so it stays on it until the last moment.
   */
  low(slows: number, over: number): boolean {
    return this.h < over + Math.min(this.speed, 80) ** 2 / (2 * slows) + 1.5 * this.speed;
  }
  /** Away from the parachute. */
  release(): this {
    this.shelled = false;
    this.shielded = false;
    return this;
  }

  /**
   * Flies on its engines to a place and stops over it. The height over the ground is the one that
   * the computer believes in, until `sees`: from there on it knows better.
   */
  fly(goal: {
    readonly x: number;
    readonly h: number;
    readonly slows: number;
    sees?: number;
  }): this {
    const { craft } = this;
    const end = this.t + 240;
    // Whoever comes too fast has to brake harder.
    const slows = Math.max(
      goal.slows,
      (1.08 * this.vh ** 2) / (2 * Math.max(20, this.h + this.wrong - goal.h)),
    );
    while (!this.down && !this.dry && this.t < end) {
      if (this.h < (goal.sees ?? 0)) this.wrong = 0;
      const high = this.h + this.wrong - goal.h;
      const far = goal.x - this.x;
      const most = craft.thrust / this.mass;
      if (
        Math.abs(high) < 0.7 &&
        Math.abs(this.vh) < 0.5 &&
        Math.abs(far) < 1.5 &&
        Math.abs(this.vx) < 0.4
      )
        break;
      const falls = high > 0 ? -Math.sqrt(2 * slows * high) : Math.sqrt(-1.2 * high);
      let ah = Math.max(-2, Math.min(most, (falls - this.vh) / 1.1 + (high > 2 ? slows : 0)));
      if (high > 2 && falls > this.vh) ah = Math.max(ah, slows);
      const up = Math.max(0.25 * MARS_GRAVITY, Math.min(most * 0.97, ah + MARS_GRAVITY));
      const along =
        Math.sign(far) * Math.min(28, Math.sqrt(2 * 1.1 * Math.abs(far)), Math.abs(far) * 0.5);
      const side = Math.min(up * LEANS, Math.sqrt(Math.max(0, most ** 2 - up ** 2)));
      this.#step(Math.max(-side, Math.min(side, (along - this.vx) / 1.4)), up);
    }
    return this;
  }
  /** Stays where it is. */
  stay(seconds: number): this {
    const end = this.t + seconds;
    while (!this.down && !this.dry && this.t < end - STEP / 2)
      this.#step(-this.vx, Math.max(0, MARS_GRAVITY - this.vh));
    return this;
  }
  /** Slowly down to a height, letting the rope out on the way, or on until the wheels touch. */
  lower(to: number, speed: number, ropes: boolean): this {
    const { rope } = this.craft;
    while (!this.down && !this.dry) {
      if (to > 0 && this.h <= to) break;
      if (ropes) this.rope = Math.min(rope, this.rope + 1.1 * STEP);
      const falls = -Math.min(speed, to > 0 ? Math.max(0.6, (this.h - to) * 0.5) : speed);
      this.#step(-this.vx, Math.max(0, MARS_GRAVITY + (falls - this.vh) / 0.8));
    }
    return this;
  }
  /** Nothing holds it any more. */
  fall(seconds = 400): this {
    const end = this.t + seconds;
    while (!this.down && this.t < end) this.#step(0, 0);
    return this;
  }
}

/** The moment of a flight at a time, between two noted ones. */
export function marsAt(path: readonly MarsMoment[], t: number): MarsMoment {
  let [low, high] = [0, path.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((path[middle]?.t ?? 0) <= t) low = middle;
    else high = middle;
  }
  const [a, b] = [path[low], path[high]];
  if (!a || !b) throw new Error('A flight without a moment.');
  const s = Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-6, b.t - a.t)));
  const mix = (key: keyof MarsMoment) => a[key] + (b[key] - a[key]) * s;
  return {
    t: mix('t'),
    x: mix('x'),
    h: mix('h'),
    vx: mix('vx'),
    vh: mix('vh'),
    power: s < 0.5 ? a.power : b.power,
    lean: mix('lean'),
    propellant: mix('propellant'),
    heat: mix('heat'),
    push: mix('push'),
    cloth: mix('cloth'),
    rope: mix('rope'),
  };
}
