import { EARTH, STANDARD_GRAVITY } from '../data/bodies.ts';
import type { Rocket } from '../data/rocket.ts';

/**
 * The climb from the pad into orbit, calculated step by step: thrust, weight, the drag of the
 * air and the turn of the Earth. The autopilot steers; the numbers decide where it ends.
 *
 * All motion is in one plane. x points up at the pad and y points east, in km, seen from space.
 */
export type AscentPhase = 'booster' | 'separation' | 'upper' | 'coast' | 'orbit';

export interface AscentSample {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Where the nose points, as an angle in the plane, rad. */
  readonly nose: number;
  readonly mass: number;
  /** Share of the full thrust of the burning stage, 0 to 1. */
  readonly throttle: number;
  readonly phase: AscentPhase;
}

export interface AscentEvents {
  readonly boosterCutoff: number;
  readonly separation: number;
  readonly upperIgnition: number;
  readonly fairing: number;
  readonly upperCutoff: number;
  readonly release: number;
}

export interface Ascent {
  readonly samples: readonly AscentSample[];
  readonly step: number;
  readonly events: AscentEvents;
  /** Propellant left in the upper stage in orbit, kg. */
  readonly propellantLeft: number;
}

export interface AscentGoal {
  readonly payload: number;
  /** km */
  readonly altitude: number;
  /** degrees */
  readonly latitude: number;
}

const STEP = 0.1;
/** One turn of the Earth against the stars, s. */
const DAY = 86164.1;
const AIR_AT_SEA = 1.225;
const AIR_HEIGHT = 7.6;
/** The fairing goes where the air can no longer heat the satellite, km. */
const FAIRING_HEIGHT = 125;
const LONGEST = 1200;

interface Steering {
  /** How far the rocket leans over after the first seconds, rad. */
  readonly kick: number;
  /** The upper stage points its nose up by atan(rise - fall * time). */
  readonly rise: number;
  readonly fall: number;
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Speed of the air and the ground at a place, km/s. Both turn with the Earth. */
function wind(b: { x: number; y: number }, latitude: number): [number, number] {
  const rate = ((2 * Math.PI) / DAY) * Math.cos((latitude * Math.PI) / 180);
  return [-b.y * rate, b.x * rate];
}

export function airDensity(altitude: number): number {
  return AIR_AT_SEA * Math.exp(-Math.max(altitude, 0) / AIR_HEIGHT);
}

function climb(rocket: Rocket, goal: AscentGoal, steering: Steering): Ascent {
  const start = wind({ x: EARTH.radius, y: 0 }, goal.latitude);
  const body: Body = { x: EARTH.radius, y: 0, vx: start[0], vy: start[1] };
  const samples: AscentSample[] = [];
  const events = {
    boosterCutoff: Infinity,
    separation: Infinity,
    upperIgnition: Infinity,
    fairing: Infinity,
    upperCutoff: Infinity,
    release: Infinity,
  };
  const { booster, upper } = rocket;
  const above = upper.dryMass + upper.propellant + rocket.fairing + goal.payload;
  let mass = booster.dryMass + booster.propellant + above;
  let boosterLeft = booster.propellant;
  let upperLeft = upper.propellant;
  let phase: AscentPhase = 'booster';
  let nose = 0;
  // An orbit's size is set by its energy alone, so the engine stops when that is right.
  const wantedEnergy = -EARTH.mu / (2 * (EARTH.radius + goal.altitude));

  for (let i = 0; i * STEP <= LONGEST; i++) {
    const t = i * STEP;
    const r = Math.hypot(body.x, body.y);
    const up = Math.atan2(body.y, body.x);
    const air = wind(body, goal.latitude);

    // What happens now.
    if (phase === 'booster' && boosterLeft <= 0) {
      phase = 'separation';
      events.boosterCutoff = t;
      events.separation = t + 2.5;
      events.upperIgnition = t + 6.5;
    }
    if (phase === 'separation') {
      if (t >= events.separation && mass > above + 1) mass = above;
      if (t >= events.upperIgnition) phase = 'upper';
    }
    if (
      events.fairing === Infinity &&
      phase === 'upper' &&
      t > events.upperIgnition + 14 &&
      r - EARTH.radius > FAIRING_HEIGHT
    ) {
      events.fairing = t;
      mass -= rocket.fairing;
    }
    if (phase === 'upper') {
      const energy = (body.vx ** 2 + body.vy ** 2) / 2 - EARTH.mu / r;
      if (energy >= wantedEnergy || upperLeft <= 0) {
        phase = 'coast';
        events.upperCutoff = t;
        events.release = t + 20;
      }
    }
    if (phase === 'coast' && t >= events.release) {
      phase = 'orbit';
      mass = goal.payload;
    }

    // Where the autopilot points the nose.
    if (phase === 'booster') {
      if (t < 8) nose = up;
      else if (t < 22) nose = up + steering.kick * smooth((t - 8) / 9);
      else nose = Math.atan2(body.vy - air[1], body.vx - air[0]);
    } else if (phase === 'upper' || phase === 'separation') {
      const since = Math.max(0, t - events.upperIgnition);
      const wanted = up + Math.PI / 2 - Math.atan(steering.rise - steering.fall * since);
      // It turns slowly from where the booster left it.
      nose += Math.max(-0.02, Math.min(0.02, wanted - nose)) * (phase === 'upper' ? 0.6 : 0);
    }

    const stage = phase === 'booster' ? booster : phase === 'upper' ? upper : null;
    let throttle = 0;
    if (stage)
      throttle = Math.min(1, (rocket.strongestPush * STANDARD_GRAVITY * mass) / stage.thrust);
    samples.push({
      t,
      x: body.x,
      y: body.y,
      vx: body.vx,
      vy: body.vy,
      nose,
      mass,
      throttle,
      phase,
    });
    if (phase === 'orbit' && t >= events.release + 60) break;

    const push = stage ? (stage.thrust * throttle) / 1000 : 0; // kN, so that kN/kg is km/s²
    const flow = stage ? (stage.thrust * throttle) / (stage.isp * STANDARD_GRAVITY) : 0;
    const direction = nose;
    const pull = (b: Body, elapsed: number): Body => {
      const size = Math.hypot(b.x, b.y);
      const gravity = -EARTH.mu / size ** 3;
      const [wx, wy] = wind(b, goal.latitude);
      const ax = b.vx - wx;
      const ay = b.vy - wy;
      const speed = Math.hypot(ax, ay) * 1000;
      const m = mass - flow * elapsed;
      const density = airDensity(size - EARTH.radius);
      // N per kg and per m/s of speed, then km/s².
      const slow = (0.5 * density * speed * rocket.drag * rocket.area) / m;
      const thrust = push / m;
      return {
        x: b.vx,
        y: b.vy,
        vx: gravity * b.x + thrust * Math.cos(direction) - slow * ax,
        vy: gravity * b.y + thrust * Math.sin(direction) - slow * ay,
      };
    };
    advance(body, pull, STEP);
    mass -= flow * STEP;
    if (phase === 'booster') boosterLeft -= flow * STEP;
    if (phase === 'upper') upperLeft -= flow * STEP;
  }
  return { samples, step: STEP, events, propellantLeft: Math.max(0, upperLeft) };
}

/** One step with the classic Runge-Kutta method. */
function advance(b: Body, rate: (b: Body, elapsed: number) => Body, h: number): void {
  const at = (k: Body, s: number): Body => ({
    x: b.x + k.x * s,
    y: b.y + k.y * s,
    vx: b.vx + k.vx * s,
    vy: b.vy + k.vy * s,
  });
  const k1 = rate(b, 0);
  const k2 = rate(at(k1, h / 2), h / 2);
  const k3 = rate(at(k2, h / 2), h / 2);
  const k4 = rate(at(k3, h), h);
  for (const key of ['x', 'y', 'vx', 'vy'] as const)
    b[key] += (h / 6) * (k1[key] + 2 * k2[key] + 2 * k3[key] + k4[key]);
}

const smooth = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};

/** How far the end of the climb is from the wanted circle: height in km and climb rate in km/s. */
function miss(ascent: Ascent, goal: AscentGoal): [number, number] {
  const end = ascent.samples[Math.round(ascent.events.upperCutoff / STEP)] ?? ascent.samples.at(-1);
  if (!end) return [Infinity, Infinity];
  const r = Math.hypot(end.x, end.y);
  return [r - EARTH.radius - goal.altitude, (end.x * end.vx + end.y * end.vy) / r];
}

/** Finds the steering that ends in the wanted circular orbit, then returns that climb. */
export function planAscent(rocket: Rocket, goal: AscentGoal, kick = 0.095): Ascent {
  let rise = 0.75;
  let fall = 0.0022;
  let best = climb(rocket, goal, { kick, rise, fall });
  let [high, fast] = miss(best, goal);
  for (let i = 0; i < 30 && (Math.abs(high) > 0.5 || Math.abs(fast) > 0.002); i++) {
    const a = miss(climb(rocket, goal, { kick, rise: rise + 1e-3, fall }), goal);
    const b = miss(climb(rocket, goal, { kick, rise, fall: fall + 1e-6 }), goal);
    const [m11, m21] = [(a[0] - high) / 1e-3, (a[1] - fast) / 1e-3];
    const [m12, m22] = [(b[0] - high) / 1e-6, (b[1] - fast) / 1e-6];
    const size = m11 * m22 - m12 * m21;
    if (!Number.isFinite(size) || size === 0) break;
    let dRise = -(high * m22 - fast * m12) / size;
    let dFall = -(fast * m11 - high * m21) / size;
    // Small steps far from the answer, so that it cannot run away.
    const much = Math.max(1, Math.abs(dRise) / 0.15, Math.abs(dFall) / 0.0005);
    dRise /= much;
    dFall /= much;
    rise += dRise;
    fall += dFall;
    best = climb(rocket, goal, { kick, rise, fall });
    [high, fast] = miss(best, goal);
  }
  return best;
}

export interface AscentState extends AscentSample {
  /** km above the ground */
  readonly altitude: number;
  /** Speed against the ground and the air, km/s. */
  readonly speed: number;
  /** Speed as an orbit counts it, km/s. */
  readonly orbitalSpeed: number;
  /** Angle travelled round the Earth from the pad, which moves along with the ground, rad. */
  readonly downrange: number;
  /** Lean of the nose from straight up towards the east, rad. */
  readonly lean: number;
  /** Pressure of the oncoming air, kPa. */
  readonly pressure: number;
}

/** The state at any moment, between the two nearest steps. */
export function ascentAt(ascent: Ascent, t: number, latitude: number): AscentState {
  const place = Math.min(Math.max(t / ascent.step, 0), ascent.samples.length - 1.0001);
  const i = Math.floor(place);
  const a = ascent.samples[i];
  const b = ascent.samples[i + 1];
  if (!a || !b) throw new Error('The climb has no samples.');
  const f = place - i;
  const h = ascent.step;
  // A curve that also fits the speeds at both ends, so that nothing jerks in slow motion.
  const curve = (p: number, v: number, q: number, w: number) => {
    const g = f * f;
    const c = g * f;
    return (
      (2 * c - 3 * g + 1) * p + (c - 2 * g + f) * h * v + (3 * g - 2 * c) * q + (c - g) * h * w
    );
  };
  const line = (p: number, q: number) => p + (q - p) * f;
  const x = curve(a.x, a.vx, b.x, b.vx);
  const y = curve(a.y, a.vy, b.y, b.vy);
  const vx = line(a.vx, b.vx);
  const vy = line(a.vy, b.vy);
  const r = Math.hypot(x, y);
  const nose = line(a.nose, b.nose);
  const [wx, wy] = wind({ x, y }, latitude);
  const speed = Math.hypot(vx - wx, vy - wy);
  const up = Math.atan2(y, x);
  const turned = ((2 * Math.PI) / DAY) * Math.cos((latitude * Math.PI) / 180) * t;
  return {
    ...a,
    t,
    x,
    y,
    vx,
    vy,
    nose,
    altitude: r - EARTH.radius,
    speed,
    orbitalSpeed: Math.hypot(vx, vy),
    downrange: up - turned,
    lean: nose - up,
    pressure: (0.5 * airDensity(r - EARTH.radius) * (speed * 1000) ** 2) / 1000,
  };
}
